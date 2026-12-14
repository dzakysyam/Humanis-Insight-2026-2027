import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { z } from 'zod';
import { LoginRateLimiter } from '@humanis/backend/server';
import { hitungHasilRiasec, type RiasecCode, type RiasecScores } from '@/lib/riasec-data';
import { getCurrentUser } from '@/lib/server/session';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export type RiasecAssessmentRecord = {
  readonly id: string;
  readonly nama: string;
  readonly nis: string;
  readonly kelas: string;
  readonly jenisKelamin: 'L' | 'P';
  readonly hollandCode: string;
  readonly dominant: RiasecCode;
  readonly scores: RiasecScores;
  readonly topTalents: readonly string[];
  readonly createdAt: string;
};

const MAX_BODY_BYTES = 16 * 1024;

const SubmitSchema = z.object({
  nama: z.string().trim().min(2, 'Nama wajib diisi minimal 2 karakter').max(120),
  nis: z.string().trim().min(2, 'NIS wajib diisi').max(32),
  kelas: z.string().trim().min(2, 'Kelas wajib diisi').max(40),
  jenisKelamin: z.enum(['L', 'P']),
  riasecAnswers: z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(5)),
  bakatAnswers: z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(1).max(5)),
});

/** Maksimal 10 pengiriman per 10 menit per akun. */
const submitLimiter = new LoginRateLimiter(10, 10 * 60 * 1000);

const memoryFallback: RiasecAssessmentRecord[] = [];
let pool: Pool | null = null;
let tableReady = false;

function getPool(): Pool | null {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) {
    pool = new Pool({ connectionString: url, max: 4 });
  }
  return pool;
}

async function ensureTable(p: Pool) {
  if (tableReady) return;
  await p.query(`
    CREATE TABLE IF NOT EXISTS humanis.riasec_assessments (
      id TEXT PRIMARY KEY,
      nama TEXT NOT NULL,
      nis TEXT NOT NULL,
      kelas TEXT NOT NULL,
      jenis_kelamin TEXT NOT NULL,
      holland_code TEXT NOT NULL,
      dominant TEXT NOT NULL,
      scores JSONB NOT NULL,
      top_talents JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  tableReady = true;
}

function jsonError(message: string, status: number, headers?: Record<string, string>) {
  return NextResponse.json({ error: { message } }, { status, headers });
}

/** Tolak permintaan lintas situs untuk mutasi berbasis cookie sesi. */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === getServices().env.appBaseUrl.replace(/\/$/, '');
  }
  return request.headers.get('sec-fetch-site') !== 'cross-site';
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError('Sesi tidak ditemukan.', 401);
  }
  const allowed =
    user.roles.includes('KEPALA_SEKOLAH') ||
    user.roles.includes('ADMIN') ||
    user.roles.includes('BK');
  if (!allowed) {
    return jsonError('Hanya Kepala Sekolah, Admin, atau Guru BK yang dapat mengakses data RIASEC.', 403);
  }

  const p = getPool();
  if (!p) {
    return NextResponse.json({ data: { records: memoryFallback } });
  }
  try {
    await ensureTable(p);
    const res = await p.query<{
      id: string;
      nama: string;
      nis: string;
      kelas: string;
      jenis_kelamin: 'L' | 'P';
      holland_code: string;
      dominant: RiasecCode;
      scores: RiasecScores;
      top_talents: string[];
      created_at: Date;
    }>(`SELECT * FROM humanis.riasec_assessments ORDER BY created_at DESC LIMIT 500`);

    const records: RiasecAssessmentRecord[] = res.rows.map((r) => ({
      id: r.id,
      nama: r.nama,
      nis: r.nis,
      kelas: r.kelas,
      jenisKelamin: r.jenis_kelamin,
      hollandCode: r.holland_code,
      dominant: r.dominant,
      scores: r.scores,
      topTalents: r.top_talents,
      createdAt: r.created_at.toISOString(),
    }));
    return NextResponse.json({ data: { records } });
  } catch {
    return jsonError('Data RIASEC sedang tidak dapat dibaca. Coba lagi nanti.', 503);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return jsonError('Permintaan ditolak karena asal tidak cocok.', 403);
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError('Silakan masuk melalui Humanis Insight sebelum mengisi asesmen.', 401);
  }
  const isStudent = user.roles.includes('SISWA');
  const isStaff =
    user.roles.includes('BK') || user.roles.includes('ADMIN') || user.roles.includes('KEPALA_SEKOLAH');
  if (!isStudent && !isStaff) {
    return jsonError('Asesmen RIASEC hanya untuk siswa atau Guru BK.', 403);
  }
  if (isStudent && !user.studentId) {
    return jsonError('Akun siswa belum terhubung dengan NIS. Hubungi Admin.', 403);
  }

  const limit = submitLimiter.consume(`riasec:${user.id}`);
  if (!limit.allowed) {
    return jsonError(`Terlalu banyak pengiriman. Coba lagi dalam ${limit.retryAfterSeconds} detik.`, 429, {
      'retry-after': String(limit.retryAfterSeconds),
    });
  }

  const text = await request.text().catch(() => '');
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) {
    return jsonError('Data asesmen terlalu besar.', 413);
  }
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    raw = null;
  }
  const parsed = SubmitSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? 'Data asesmen tidak lengkap.', 400);
  }

  // Siswa hanya boleh mengisi untuk NIS miliknya sendiri; NIS diambil dari sesi, bukan dari browser.
  const nis = isStudent ? String(user.studentId) : parsed.data.nis;

  const riasecNums: Record<number, number> = {};
  for (const [k, v] of Object.entries(parsed.data.riasecAnswers)) riasecNums[Number(k)] = v;
  const bakatNums: Record<number, number> = {};
  for (const [k, v] of Object.entries(parsed.data.bakatAnswers)) bakatNums[Number(k)] = v;

  const result = hitungHasilRiasec(riasecNums, bakatNums);
  const record: RiasecAssessmentRecord = {
    id: randomUUID(),
    nama: parsed.data.nama,
    nis,
    kelas: parsed.data.kelas,
    jenisKelamin: parsed.data.jenisKelamin,
    hollandCode: result.hollandCode,
    dominant: result.dominant,
    scores: result.scores,
    topTalents: result.topTalents,
    createdAt: new Date().toISOString(),
  };

  const p = getPool();
  if (!p) {
    // Mode demo tanpa DATABASE_URL: data hanya di memori proses.
    memoryFallback.unshift(record);
    if (memoryFallback.length > 500) memoryFallback.length = 500;
    return NextResponse.json({ data: { record } }, { status: 201 });
  }

  try {
    await ensureTable(p);
    await p.query(
      `INSERT INTO humanis.riasec_assessments
       (id, nama, nis, kelas, jenis_kelamin, holland_code, dominant, scores, top_talents, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::timestamptz)`,
      [
        record.id,
        record.nama,
        record.nis,
        record.kelas,
        record.jenisKelamin,
        record.hollandCode,
        record.dominant,
        JSON.stringify(record.scores),
        JSON.stringify(record.topTalents),
        record.createdAt,
      ],
    );
  } catch {
    // Jangan pura-pura tersimpan bila database gagal.
    return jsonError('Hasil asesmen belum tersimpan. Coba lagi beberapa saat lagi.', 503);
  }

  return NextResponse.json({ data: { record } }, { status: 201 });
}
