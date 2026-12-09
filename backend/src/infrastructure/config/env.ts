import { z } from 'zod';
import { ConfigurationError } from '../../domain/shared/domain-error';

/**
 * Validasi environment aplikasi.
 *
 * Secret tidak pernah dicetak. Kegagalan validasi menghasilkan pesan yang
 * menyebut nama variabel, bukan nilainya.
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_BASE_URL: z.string().url().default('http://localhost:3000'),
    SESSION_SECRET: z.string().min(32).optional(),
    SESSION_TTL_SECONDS: z.coerce.number().int().positive().max(60 * 60 * 24 * 7).default(28_800),
    DATABASE_URL: z.string().min(1).optional(),
    DEV_SESSION_HARNESS: z.enum(['true', 'false']).default('false'),
    OIDC_ISSUER: z.string().url().optional(),
    OIDC_PRIVATE_KEY_PEM: z.string().min(64).optional(),
    SERVICE_AUDIENCE: z.string().min(1).default('smk-tiara-nusa-services'),
    SENTRA_DECISION_CALLBACK_URL: z.string().url().optional(),
    TRUST_PROXY: z.enum(['true', 'false']).default('false'),
    LOGIN_RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().min(1).max(200).default(10),
    LOGIN_RATE_LIMIT_IP_MAX: z.coerce.number().int().min(5).max(1000).default(60),
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(10).max(3600).default(300),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production') {
      if (!value.SESSION_SECRET) {
        ctx.addIssue({
          code: 'custom',
          path: ['SESSION_SECRET'],
          message: 'SESSION_SECRET wajib diisi pada NODE_ENV=production.',
        });
      }
      // Tanpa basis data, Humanis memakai repositori memori berisi akun contoh dengan kata sandi
      // yang tertulis di kode sumber. Itu tidak boleh terjadi di produksi.
      if (!value.DATABASE_URL) {
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message: 'DATABASE_URL wajib diisi pada NODE_ENV=production (tanpa itu akun contoh aktif).',
        });
      }
      if (value.DEV_SESSION_HARNESS === 'true') {
        ctx.addIssue({
          code: 'custom',
          path: ['DEV_SESSION_HARNESS'],
          message: 'DEV_SESSION_HARNESS tidak boleh aktif pada NODE_ENV=production.',
        });
      }
    }
  });

export type AppEnv = {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly appBaseUrl: string;
  readonly sessionSecret: string | null;
  readonly sessionTtlSeconds: number;
  readonly databaseUrl: string | null;
  readonly devSessionHarnessEnabled: boolean;
  readonly oidcIssuer?: string;
  readonly oidcPrivateKeyPem?: string | null;
  readonly serviceAudience?: string;
  readonly sentraDecisionCallbackUrl?: string | null;
  readonly trustProxy?: boolean;
  readonly loginRateLimitAccountMax?: number;
  readonly loginRateLimitIpMax?: number;
  readonly loginRateLimitWindowSeconds?: number;
  /** JSON kode bidang -> sistem sumber, mis. {"TU":["SENTRA"]}. Kosong = pemetaan bawaan. */
  readonly fieldSourceMapJson?: string | null;
  /** Bulan pertama (YYYY-MM) laporan bulanan diwajibkan. Kosong = mulai bulan berjalan. */
  readonly complianceStartMonth?: string | null;
  /** Tanggal mulai pengingat laporan bulan berjalan (1 sampai 28). Bawaan 20. */
  readonly reportReminderStartDay?: number;
};

export type EnvSource = Record<string, string | undefined>;

/**
 * Baca dan validasi environment.
 * Melempar ConfigurationError bila tidak valid.
 */
export function loadEnv(source: EnvSource = process.env): AppEnv {
  const parsed = EnvSchema.safeParse({
    NODE_ENV: source.NODE_ENV,
    APP_BASE_URL: source.APP_BASE_URL,
    SESSION_SECRET: source.SESSION_SECRET,
    SESSION_TTL_SECONDS: source.SESSION_TTL_SECONDS,
    DATABASE_URL: source.DATABASE_URL,
    DEV_SESSION_HARNESS: source.DEV_SESSION_HARNESS,
    OIDC_ISSUER: source.OIDC_ISSUER || undefined,
    OIDC_PRIVATE_KEY_PEM: source.OIDC_PRIVATE_KEY_PEM || undefined,
    SERVICE_AUDIENCE: source.SERVICE_AUDIENCE || undefined,
    SENTRA_DECISION_CALLBACK_URL: source.SENTRA_DECISION_CALLBACK_URL || undefined,
    TRUST_PROXY: source.TRUST_PROXY,
    LOGIN_RATE_LIMIT_ACCOUNT_MAX: source.LOGIN_RATE_LIMIT_ACCOUNT_MAX,
    LOGIN_RATE_LIMIT_IP_MAX: source.LOGIN_RATE_LIMIT_IP_MAX,
    LOGIN_RATE_LIMIT_WINDOW_SECONDS: source.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
  });

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ConfigurationError(`Konfigurasi environment tidak valid: ${problems}`);
  }

  const value = parsed.data;
  const sessionSecret = value.SESSION_SECRET?.trim();
  const databaseUrl = value.DATABASE_URL?.trim();
  const oidcPrivateKeyPem = value.OIDC_PRIVATE_KEY_PEM?.trim();
  const sentraDecisionCallbackUrl = value.SENTRA_DECISION_CALLBACK_URL?.trim();

  return {
    nodeEnv: value.NODE_ENV,
    appBaseUrl: value.APP_BASE_URL,
    sessionSecret: sessionSecret ? sessionSecret : null,
    sessionTtlSeconds: value.SESSION_TTL_SECONDS,
    databaseUrl: databaseUrl ? databaseUrl : null,
    devSessionHarnessEnabled:
      value.DEV_SESSION_HARNESS === 'true' && value.NODE_ENV !== 'production',
    oidcIssuer: (value.OIDC_ISSUER ?? value.APP_BASE_URL).replace(/\/$/, ''),
    oidcPrivateKeyPem: oidcPrivateKeyPem ? oidcPrivateKeyPem : null,
    serviceAudience: value.SERVICE_AUDIENCE,
    sentraDecisionCallbackUrl: sentraDecisionCallbackUrl ? sentraDecisionCallbackUrl : null,
    trustProxy: value.TRUST_PROXY === 'true',
    loginRateLimitAccountMax: value.LOGIN_RATE_LIMIT_ACCOUNT_MAX,
    loginRateLimitIpMax: value.LOGIN_RATE_LIMIT_IP_MAX,
    loginRateLimitWindowSeconds: value.LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    fieldSourceMapJson: source.FIELD_SOURCE_MAP?.trim() || null,
    complianceStartMonth: /^\d{4}-(0[1-9]|1[0-2])$/.test(source.COMPLIANCE_START_MONTH?.trim() ?? '')
      ? source.COMPLIANCE_START_MONTH!.trim()
      : null,
    reportReminderStartDay: clampDay(source.REPORT_REMINDER_START_DAY),
  };
}

function clampDay(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 28 ? n : 20;
}
