import type { ModuleKey } from '@humanis/backend';

export type LauncherAppEnvironment = 'development' | 'staging' | 'production';
export type LauncherModuleKey = Exclude<ModuleKey, 'HUMANIS'>;

export type LauncherAppEntry = {
  readonly key: LauncherModuleKey;
  readonly appId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly order: number;
  readonly oidcClientId: string;
  readonly envVar: string;
  readonly targetUrl: string | null;
  readonly isExternal: boolean;
  readonly statusLabel: string;
  readonly isActive: boolean;
};

export function resolveAppEnvironment(): LauncherAppEnvironment {
  const raw = process.env.APP_ENV?.trim().toLowerCase();
  if (raw === 'production' || raw === 'staging' || raw === 'development') {
    return raw;
  }
  return process.env.NODE_ENV === 'production' ? 'production' : 'development';
}

function readLocalSafeUrl(envValue: string | undefined, fallback: string | null, env: LauncherAppEnvironment): string | null {
  const trimmed = envValue?.trim();
  if (trimmed) {
    // Pada development lokal, tolak fallback otomatis ke domain produksi kecuali diatur eksplisit melalui APP_ENV=production.
    if (env === 'development' && trimmed.includes('.smktiaranusa.sch.id')) {
      return null;
    }
    return trimmed;
  }
  return fallback;
}

/**
 * Registry launcher aplikasi sekolah berbasis environment (panduan.md Bagian 6 & 11).
 *
 * Pada mode development, aplikasi yang belum memiliki versi localhost aktif tidak pernah
 * diarahkan ke server produksi PHP sekolah (*.smktiaranusa.sch.id).
 */
function toSsoEntryUrl(rawUrl: string | null, ssoPath: string): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith('/')) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${ssoPath}`;
  } catch {
    return rawUrl;
  }
}

export function resolveLauncherRegistry(): Record<LauncherModuleKey, LauncherAppEntry> {
  const env = resolveAppEnvironment();
  const isProd = env === 'production';

  const sentraUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.SENTRA_APP_URL,
      isProd ? 'https://sentra-tu-smktn.vercel.app' : 'http://localhost:3100/dashboard',
      env,
    ),
    '/api/auth/login?returnTo=%2Fdashboard',
  );
  const tracerUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.TRACER_APP_URL || process.env.TRACER_STUDY_PUBLIC_URL,
      isProd ? 'https://tracer-study-smktn.vercel.app' : 'http://localhost:3200',
      env,
    ),
    '/api/v1/auth/login?returnTo=%2F',
  );
  const eraportUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.ERAPORT_APP_URL,
      isProd ? 'https://eraport-smktn.vercel.app' : null,
      env,
    ),
    '/api/auth/login?returnTo=%2Fdasbor',
  );
  const riasecUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.RIASEC_APP_URL,
      isProd ? 'https://riasec-smktn.vercel.app' : 'http://localhost:3203',
      env,
    ),
    '/api/auth/login?returnTo=%2Fbk',
  );
  const epointUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.EPOINT_APP_URL,
      isProd ? 'https://epoint-smktn.vercel.app' : 'http://localhost:3202',
      env,
    ),
    '/api/auth/login?returnTo=%2F',
  );
  const prestaUrl = toSsoEntryUrl(
    readLocalSafeUrl(
      process.env.PRESTA_APP_URL || process.env.PRESTA_PUBLIC_URL,
      isProd ? 'https://presta-smktn.vercel.app' : 'http://localhost:3302/dasbor',
      env,
    ),
    '/api/auth/login?returnTo=%2Fdasbor',
  );

  return {
    TATA_USAHA: {
      key: 'TATA_USAHA',
      appId: 'sentra-tu',
      title: 'SENTRA (Tata Usaha)',
      subtitle: 'Keuangan, SPP & Persuratan',
      order: 1,
      oidcClientId: 'sentra-tu',
      envVar: 'SENTRA_APP_URL',
      targetUrl: sentraUrl,
      isExternal: Boolean(sentraUrl),
      statusLabel: sentraUrl ? 'Aktif (SSO OIDC)' : 'Belum dikonfigurasi',
      isActive: Boolean(sentraUrl),
    },
    ALUMNI: {
      key: 'ALUMNI',
      appId: 'tracer-study',
      title: 'Tracer Study',
      subtitle: 'Pelacakan Alumni & BK',
      order: 2,
      oidcClientId: 'tracer-study',
      envVar: 'TRACER_APP_URL',
      targetUrl: tracerUrl,
      isExternal: Boolean(tracerUrl),
      statusLabel: tracerUrl ? 'Aktif (SSO OIDC)' : 'Belum dikonfigurasi',
      isActive: Boolean(tracerUrl),
    },
    EPOINT: {
      key: 'EPOINT',
      appId: 'epoint-app',
      title: 'E-Point',
      subtitle: 'Tata Tertib & Poin',
      order: 3,
      oidcClientId: 'epoint-app',
      envVar: 'EPOINT_APP_URL',
      targetUrl: epointUrl,
      isExternal: Boolean(epointUrl),
      statusLabel: epointUrl ? 'Aktif (SSO OIDC)' : 'Tahap migrasi lokal',
      isActive: Boolean(epointUrl),
    },
    RIASEC: {
      key: 'RIASEC',
      appId: 'riasec-app',
      title: 'RIASEC',
      subtitle: 'Minat & Bakat Holland',
      order: 4,
      oidcClientId: 'riasec-app',
      envVar: 'RIASEC_APP_URL',
      targetUrl: riasecUrl,
      isExternal: Boolean(riasecUrl && !riasecUrl.startsWith('/')),
      statusLabel: riasecUrl ? 'Aktif (SSO OIDC)' : 'Tahap migrasi lokal',
      isActive: Boolean(riasecUrl),
    },
    PRESTA: {
      key: 'PRESTA',
      appId: 'presta-app',
      title: 'Presta',
      subtitle: 'Presensi QR & Kehadiran',
      order: 5,
      oidcClientId: 'presta-app',
      envVar: 'PRESTA_APP_URL',
      targetUrl: prestaUrl,
      isExternal: Boolean(prestaUrl),
      statusLabel: prestaUrl ? 'Aktif (SSO OIDC)' : 'Belum dikonfigurasi',
      isActive: Boolean(prestaUrl),
    },
    ERAPORT: {
      key: 'ERAPORT',
      appId: 'eraport-app',
      title: 'E-raport',
      subtitle: 'Raport Siswa',
      order: 6,
      oidcClientId: 'eraport-app',
      envVar: 'ERAPORT_APP_URL',
      targetUrl: eraportUrl,
      isExternal: Boolean(eraportUrl),
      statusLabel: eraportUrl ? 'Aktif (SSO OIDC)' : 'Tahap migrasi lokal',
      isActive: Boolean(eraportUrl),
    },
  };
}
