import { createComplianceController } from '@humanis/backend/server';
import { getSharedPgPool } from '@/lib/server/pg-pool';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

const SOURCE_TO_MODULE: Record<string, string> = {
  SENTRA: 'TATA_USAHA',
  TRACER_STUDY: 'ALUMNI',
  EPOINT: 'EPOINT',
  PRESTA: 'PRESTA',
};

let feedbackTableEnsured = false;

export async function GET(request: Request): Promise<Response> {
  const res = await createComplianceController(getServices()).forService(request);
  if (!res.ok) return res;

  const rawText = await res.text();
  try {
    const body = JSON.parse(rawText) as {
      data?: {
        generatedAt: string;
        source: string;
        fields: Array<{
          fieldCode: string;
          fieldName: string;
          reminderEnabled: boolean;
          items: Array<Record<string, unknown>>;
        }>;
      };
    };

    const source = body?.data?.source ?? '';
    const moduleKey = SOURCE_TO_MODULE[source];
    const pool = getSharedPgPool();
    if (body?.data && moduleKey && pool) {
      if (!feedbackTableEnsured) {
        await pool.query(`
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
        feedbackTableEnsured = true;
      }
      const fb = await pool.query<{
        id: string;
        author_name: string;
        author_role: string;
        category: string;
        message: string;
        created_at: Date;
      }>(
        `SELECT id, author_name, author_role, category, message, created_at
         FROM humanis.field_feedback
         WHERE module_key = $1
         ORDER BY created_at DESC
         LIMIT 5`,
        [moduleKey],
      );

      if (fb.rows.length > 0) {
        const feedbackItems = fb.rows.map((row) => ({
          kind: `FEEDBACK_${row.id.slice(0, 8)}`,
          severity: row.category === 'REVISI' ? 'REVISI' : 'BELUM',
          title:
            row.category === 'REVISI'
              ? `Catatan Revisi dari ${row.author_name}`
              : row.category === 'APRESIASI'
                ? `Apresiasi dari ${row.author_name}`
                : row.category === 'BALASAN'
                  ? `Tanggapan ${row.author_name}`
                  : `Arahan Pimpinan (${row.author_name})`,
          detail: `${row.author_role} · ${row.created_at.toLocaleString('id-ID', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Jakarta',
          })} WIB`,
          feedback: row.message,
          sourceSystem: source,
          sourceLabel: `${row.author_name} · Humanis`,
          dueAt: null,
        }));

        if (body.data.fields.length === 0) {
          body.data.fields.push({
            fieldCode: moduleKey,
            fieldName: source,
            reminderEnabled: true,
            items: feedbackItems,
          });
        } else {
          body.data.fields[0]!.items = [...feedbackItems, ...body.data.fields[0]!.items];
        }
      }
    }

    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  } catch {
    return new Response(rawText, {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }
}
