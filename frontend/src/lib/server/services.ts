import {
  DEMO_SSO_PASSWORD,
  createDatabaseProbe,
  createPrismaClient,
  createServices,
  loadEnv,
} from '@humanis/backend/server';
import type { AppServices } from '@humanis/backend/server';

/**
 * Composition root sisi server.
 *
 * Dependency dirangkai sekali per proses server dan disimpan pada globalThis
 * supaya hot reload pada mode pengembangan tidak membuat koneksi database
 * baru setiap kali modul dimuat ulang.
 */
const globalCache = globalThis as typeof globalThis & {
  __humanisServices?: AppServices;
};

export function getServices(): AppServices {
  if (
    globalCache.__humanisServices?.humanisService &&
    typeof globalCache.__humanisServices.humanisService.updateSchoolProfile === 'function' &&
    typeof globalCache.__humanisServices.manageRbac.createAccount === 'function' &&
    typeof globalCache.__humanisServices.manageRbac.updateOwnProfile === 'function' &&
    typeof globalCache.__humanisServices.oidcProvider?.getDiscoveryDocument === 'function' &&
    typeof globalCache.__humanisServices.fieldIntegrationInbox?.ingestReport === 'function'
  ) {
    return globalCache.__humanisServices;
  }

  const env = loadEnv();
  const prisma = env.databaseUrl ? createPrismaClient(env.databaseUrl) : undefined;
  const databaseProbe = prisma ? createDatabaseProbe(prisma) : undefined;

  const services = createServices({
    env,
    ...(prisma ? { prisma } : {}),
    ...(databaseProbe ? { databaseProbe } : {}),
  });

  globalCache.__humanisServices = services;
  return services;
}

export function getDemoSsoPassword(): string | null {
  return getServices().env.nodeEnv !== 'production' ? DEMO_SSO_PASSWORD : null;
}
