import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { Pool } from 'pg';
import { z } from 'zod';
import { canAccessModule, isModuleKey, ROLE_LABELS, type ModuleKey } from '@humanis/backend';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export type FieldFeedbackRecord = {
  readonly id: string;
  readonly moduleKey: ModuleKey;
  readonly authorName: string;
  readonly authorRole: string;
  readonly category: 'ARAHAN' | 'REVISI' | 'APRESIASI' | 'BALASAN';
  readonly message: string;
  readonly createdAt: string;
};

const PostSchema = z.object({
  moduleKey: z.string().trim().toUpperCase(),
  category: z.enum(['ARAHAN', 'REVISI', 'APRESIASI', 'BALASAN']).default('ARAHAN'),
  message: z.string().trim().min(3, 'Isi feedback minimal 3 karakter.').max(1000),
});

const memoryFallback: FieldFeedbackRecord[] = [];
let pool: Pool | null = null;
let ready = false;

function getPool(): Pool | null {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) return null;
  if (!pool) pool = new Pool({ connectionString: url, max: 4 });
  return pool;
}

async function ensureTable(p: Pool) {
  if (ready) return;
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
  ready = true;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }

  const url = new URL(request.url);
  const rawMod = url.searchParams.get('moduleKey')?.trim().toUpperCase() ?? null;
  const filterKey = rawMod && isModuleKey(rawMod) ? rawMod : null;

  if (filterKey && !user.roles.some((r) => canAccessModule(r, filterKey))) {
    return NextResponse.json({ error: { message: 'Tidak memiliki akses ke bidang ini.' } }, { status: 403 });
  }

  const p = getPool();
  if (!p) {
    const filtered = filterKey ? memoryFallback.filter((f) => f.moduleKey === filterKey) : memoryFallback;
    return NextResponse.json({ data: { items: filtered.slice(0, 50) } });
  }

  try {
    await ensureTable(p);
    const res = filterKey
      ? await p.query<{
          id: string;
          module_key: ModuleKey;
          author_name: string;
          author_role: string;
          category: FieldFeedbackRecord['category'];
          message: string;
          created_at: Date;
        }>(
          `SELECT * FROM humanis.field_feedback WHERE module_key = $1 ORDER BY created_at DESC LIMIT 50`,
          [filterKey],
        )
      : await p.query<{
          id: string;
          module_key: ModuleKey;
          author_name: string;
          author_role: string;
          category: FieldFeedbackRecord['category'];
          message: string;
          created_at: Date;
        }>(`SELECT * FROM humanis.field_feedback ORDER BY created_at DESC LIMIT 50`);

    const items: FieldFeedbackRecord[] = res.rows.map((r) => ({
      id: r.id,
      moduleKey: r.module_key,
      authorName: r.author_name,
      authorRole: r.author_role,
      category: r.category,
      message: r.message,
      createdAt: r.created_at.toISOString(),
    }));
    return NextResponse.json({ data: { items } });
  } catch {
    return NextResponse.json({ data: { items: memoryFallback.slice(0, 50) } });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }
  if (user.roles.includes('SISWA')) {
    return NextResponse.json({ error: { message: 'Siswa tidak dapat mengirim feedback bidang.' } }, { status: 403 });
  }

  const raw = await request.json().catch(() => null);
  const parsed = PostSchema.safeParse(raw);
  if (!parsed.success || !isModuleKey(parsed.data.moduleKey)) {
    return NextResponse.json(
      { error: { message: parsed.success ? 'Modul bidang tidak valid.' : parsed.error.issues[0]?.message ?? 'Isi feedback tidak valid.' } },
      { status: 400 },
    );
  }

  const moduleKey = parsed.data.moduleKey;
  if (!user.roles.some((r) => canAccessModule(r, moduleKey))) {
    return NextResponse.json({ error: { message: 'Role Anda tidak memiliki akses ke bidang ini.' } }, { status: 403 });
  }

  const isHead = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN');
  const category = isHead ? parsed.data.category : 'BALASAN';
  const record: FieldFeedbackRecord = {
    id: randomUUID(),
    moduleKey,
    authorName: user.displayName,
    authorRole: user.roles.map((r) => ROLE_LABELS[r]).join(', '),
    category,
    message: parsed.data.message,
    createdAt: new Date().toISOString(),
  };

  const p = getPool();
  if (p) {
    try {
      await ensureTable(p);
      await p.query(
        `INSERT INTO humanis.field_feedback (id, module_key, author_name, author_role, category, message, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)`,
        [
          record.id,
          record.moduleKey,
          record.authorName,
          record.authorRole,
          record.category,
          record.message,
          record.createdAt,
        ],
      );
    } catch {
      memoryFallback.unshift(record);
    }
  } else {
    memoryFallback.unshift(record);
  }

  return NextResponse.json({ data: { item: record } }, { status: 201 });
}
