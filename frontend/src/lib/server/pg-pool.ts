import { Pool } from 'pg';

let sharedPool: Pool | null = null;

/**
 * Shared PostgreSQL pool for auxiliary tables (field_feedback, riasec_assessments)
 * on Vercel serverless. Kept at max=1 with aggressive idle release so all 5 portals
 * comfortably stay far below Supabase's session pooler limit.
 */
export function getSharedPgPool(): Pool | null {
  const raw = (process.env.DATABASE_URL || process.env.DIRECT_URL)?.trim();
  if (!raw) return null;
  if (!sharedPool) {
    let connectionString = raw;
    try {
      const parsed = new URL(raw);
      if (process.env.VERCEL && parsed.hostname.endsWith('.pooler.supabase.com')) {
        if (!parsed.port || parsed.port === '5432') {
          parsed.port = '6543';
        }
      }
      connectionString = parsed.toString();
    } catch {
      connectionString = raw;
    }
    const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    const caCert = process.env.PG_CA_CERT?.replace(/\\n/g, '\n');
    sharedPool = new Pool({
      connectionString,
      max: 1,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 2_000,
      allowExitOnIdle: true,
      ssl: isLocal
        ? undefined
        : {
            rejectUnauthorized: process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false',
            ...(caCert ? { ca: caCert } : {}),
          },
    });
  }
  return sharedPool;
}
