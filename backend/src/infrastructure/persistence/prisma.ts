import { PrismaPg } from '@prisma/adapter-pg';
import type { DatabaseProbe } from '../../application/health/check-health';
import { PrismaClient } from './generated/prisma/client';

/**
 * Klien Prisma dengan driver adapter.
 *
 * Prisma 7 memakai driver adapter, jadi koneksi postgres ditangani oleh
 * paket pg dan bukan oleh Prisma Client sendiri.
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  const parsed = new URL(databaseUrl);
  const schema = parsed.searchParams.get('schema') ?? undefined;
  const isServerless = Boolean(process.env.VERCEL);
  if (isServerless && parsed.hostname.endsWith('.pooler.supabase.com')) {
    if (!parsed.port || parsed.port === '5432') {
      parsed.port = '6543';
    }
  }
  const normalizedUrl = parsed.toString();
  const defaultMax = isServerless ? 2 : 10;
  const adapter = new PrismaPg(
    {
      connectionString: normalizedUrl,
      max: Number(process.env.PG_POOL_MAX ?? defaultMax),
      idleTimeoutMillis: isServerless ? 3_000 : 15_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    },
    schema ? { schema } : undefined,
  );
  return new PrismaClient({ adapter });
}

/**
 * Pemeriksaan kesehatan database.
 *
 * Hanya mengembalikan pass bila query benar-benar dijalankan. Bila koneksi
 * gagal, statusnya fail dan detailnya tidak membocorkan kredensial.
 */
export function createDatabaseProbe(client: PrismaClient): DatabaseProbe {
  return {
    async check() {
      try {
        await client.$queryRaw`SELECT 1`;
        return { name: 'database', status: 'pass', detail: 'Koneksi database berhasil diperiksa.' };
      } catch {
        return {
          name: 'database',
          status: 'fail',
          detail: 'Koneksi database tidak dapat diperiksa.',
        };
      }
    },
  };
}
