import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { z } from 'zod';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

const SERVICE_TO_MODULE: Record<string, string> = {
  'sentra-tu': 'TATA_USAHA',
  'tracer-study': 'ALUMNI',
  'epoint-v2': 'EPOINT',
  'presta-v2': 'PRESTA',
};

const BodySchema = z.object({
  authorName: z.string().trim().min(1).max(120),
  authorRole: z.string().trim().min(1).max(80),
  category: z.enum(['ARAHAN', 'REVISI', 'APRESIASI', 'BALASAN']).default('BALASAN'),
  message: z.string().trim().min(3, 'Isi feedback minimal 3 karakter.').max(1000),
});

let pool: Pool | null = null;
function getPool(): Pool | null {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) pool = new Pool({ connectionString: url, max: 3 });
  return pool;
}

/**
 * Menerima feedback / tanggapan real-time dari website bidang (SENTRA, Tracer Study, E-Point, PRESTA)
 * menggunakan RS256 service+jwt dan langsung memicu notifikasi Kepala Sekolah di Humanis Insight.
 */
export async function POST(request: Request) {
  let claims: Record<string, unknown>;
  try {
    claims = getServices().fieldIntegrationInbox.verifyServiceToken(
      request.headers.get('authorization'),
      'compliance:read',
    );
  } catch {
    return NextResponse.json({ error: { message: 'Token layanan tidak valid.' } }, { status: 401 });
  }

  const serviceSub = typeof claims.sub === 'string' ? claims.sub : '';
  const moduleKey = SERVICE_TO_MODULE[serviceSub];
  if (!moduleKey) {
    return NextResponse.json({ error: { message: 'Subjek layanan tidak dikenali.' } }, { status: 403 });
  }

  const raw = await request.json().catch(() => null);
  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: { message: parsed.error.issues[0]?.message ?? 'Isi feedback tidak valid.' } },
      { status: 400 },
    );
  }

  const p = getPool();
  if (!p) {
    return NextResponse.json({ error: { message: 'Database Humanis belum dikonfigurasi.' } }, { status: 503 });
  }

  const id = randomUUID();
  const createdAt = new Date().toISOString();
  try {
    await p.query(`
      CREATE TABLE IF NOT EXISTS humanis.field_feedback (
        id TEXT PRIMARY KEY,
        module_key TEXT NOT NULL,
        author_name TEXT NOT NULL,
        author_role TEXT NOT NULL,
        category TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await p.query(
      `INSERT INTO humanis.field_feedback (id, module_key, author_name, author_role, category, message, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        moduleKey,
        parsed.data.authorName,
        parsed.data.authorRole,
        parsed.data.category,
        parsed.data.message,
        createdAt,
      ],
    );
    return NextResponse.json(
      {
        data: {
          id,
          moduleKey,
          authorName: parsed.data.authorName,
          authorRole: parsed.data.authorRole,
          category: parsed.data.category,
          message: parsed.data.message,
          createdAt,
        },
      },
      { status: 201, headers: { 'cache-control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: { message: 'Gagal menyimpan feedback lintas bidang.' } }, { status: 500 });
  }
}
