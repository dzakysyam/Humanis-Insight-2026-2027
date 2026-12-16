import { Pool } from 'pg';

let sharedPool: Pool | null = null;

/**
 * Shared PostgreSQL pool for auxiliary tables (field_feedback, riasec_assessments)
 * on Vercel serverless. Kept at max=1 with aggressive idle release so all 5 portals
 * comfortably stay far below Supabase's session pooler limit.
 */
export function getSharedPgPool(): Pool | null {
  const url = (process.env.DATABASE_URL || process.env.DIRECT_URL)?.trim();
  if (!url) return null;
  if (!sharedPool) {
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    sharedPool = new Pool({
      connectionString: url,
      max: 1,
      connectionTimeoutMillis: 6000,
      idleTimeoutMillis: 2000,
      allowExitOnIdle: true,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }
  return sharedPool;
}
