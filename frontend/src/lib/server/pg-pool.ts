import { Pool } from 'pg';

let sharedPool: Pool | null = null;

/**
 * Shared PostgreSQL pool for lightweight auxiliary tables (field_feedback, riasec_assessments)
 * on Vercel serverless. Prefers DATABASE_URL (IPv4 Supavisor pooler) with TLS enabled for cloud DBs.
 */
export function getSharedPgPool(): Pool | null {
  const url = (process.env.DATABASE_URL || process.env.DIRECT_URL)?.trim();
  if (!url) return null;
  if (!sharedPool) {
    const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
    sharedPool = new Pool({
      connectionString: url,
      max: 4,
      connectionTimeoutMillis: 4000,
      idleTimeoutMillis: 15000,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
  }
  return sharedPool;
}
