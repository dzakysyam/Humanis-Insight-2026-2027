import { randomBytes } from 'node:crypto';
import { ManagePassword } from '../../application/identity/manage-password';
import type { Mailer, PasswordLifecycleStore } from '../../application/identity/ports/password-lifecycle-port';
import { InMemoryPasswordLifecycleStore, PrismaPasswordLifecycleStore } from '../../infrastructure/auth/password-lifecycle-store';
import { bacaKonfigSmtp, SmtpMailer } from '../../infrastructure/mail/smtp-mailer';
import { CheckHealth, type DatabaseProbe } from '../../application/health/check-health';
import { AuthorizeModuleAccess } from '../../application/authorization/authorize-module-access';
import { ListAccessibleModules } from '../../application/authorization/list-accessible-modules';
import { ListReportingPeriods } from '../../application/reporting/list-reporting-periods';
import {
  FieldReportService,
  SimulatedFieldGateway,
  type FieldDecisionGateway,
} from '../../application/reporting/field-report-service';
import { AuthenticateSso } from '../../application/identity/authenticate-sso';
import { ManageRbac } from '../../application/identity/manage-rbac';
import { HumanisService } from '../../application/humanis/humanis-service';
import type { HumanisRepository } from '../../application/humanis/ports/humanis-repository-port';
import type { IdentityRepository } from '../../application/identity/ports/identity-repository-port';
import type { PasswordHasher } from '../../application/identity/ports/password-hasher-port';
import type { AuditSink } from '../../application/authorization/ports/audit-port';
import type { SessionIssuer } from '../../application/authorization/ports/session-issuer-port';
import type { SessionProvider } from '../../application/authorization/ports/session-port';
import { loadEnv, type AppEnv } from '../../infrastructure/config/env';
import { LoggingAuditSink } from '../../infrastructure/audit/logging-audit-sink';
import { DistributedLoginRateLimiter } from '../../infrastructure/auth/distributed-rate-limiter';
import { InMemoryIdentityRepository } from '../../infrastructure/auth/in-memory-identity-repository';
import { LoginRateLimiter } from '../../infrastructure/auth/login-rate-limiter';
import { PrismaIdentityRepository } from '../../infrastructure/auth/prisma-identity-repository';
import { ScryptPasswordHasher } from '../../infrastructure/auth/scrypt-password-hasher';
import { InMemoryHumanisRepository } from '../../infrastructure/humanis/in-memory-humanis-repository';
import { PrismaHumanisRepository } from '../../infrastructure/humanis/prisma-humanis-repository';
import { OidcProviderService } from '../../infrastructure/oidc/oidc-provider-service';
import { loadRsaSigningMaterial, type RsaSigningMaterial } from '../../infrastructure/oidc/rsa-keypair';
import type { PrismaClient } from '../../infrastructure/persistence/generated/prisma/client';
import { FieldIntegrationInboxService } from '../../infrastructure/reporting/field-integration-inbox';
import { FieldComplianceService, parseFieldSourceMap } from '../../infrastructure/reporting/field-compliance-service';
import { DEFAULT_FIELD_SOURCE_MAP } from '../../domain/reporting/field-compliance';
import { ProfilePhotoService } from '../../infrastructure/account/profile-photo-service';
import { StrukturSekolahService } from '../../infrastructure/account/struktur-sekolah-service';
import { CookieSessionProvider } from '../../infrastructure/session/cookie-session-provider';
import { HmacSessionIssuer } from '../../infrastructure/session/hmac-session-issuer';
import { verifySessionToken } from '../../infrastructure/session/hmac-session-token';
import { InMemorySessionRevocationStore } from '../../infrastructure/session/in-memory-session-revocation';
import { LiveIdentitySessionProvider } from '../../infrastructure/session/live-session-provider';

export const APP_VERSION = '0.2.0';

export type AppServices = {
  readonly env: AppEnv;
  readonly checkHealth: CheckHealth;
  readonly authorizeModuleAccess: AuthorizeModuleAccess;
  readonly listAccessibleModules: ListAccessibleModules;
  readonly listReportingPeriods: ListReportingPeriods;
  readonly authenticateSso: AuthenticateSso;
  readonly manageRbac: ManageRbac;
  readonly humanisService: HumanisService;
  readonly humanisRepository: HumanisRepository;
  readonly fieldReports: FieldReportService | null;
  readonly fieldIntegrationInbox: FieldIntegrationInboxService;
  readonly fieldCompliance: FieldComplianceService;
  readonly profilePhotos: ProfilePhotoService;
  readonly strukturSekolah: StrukturSekolahService;
  readonly oidcProvider: OidcProviderService;
  readonly signingKeys: RsaSigningMaterial | null;
  readonly identityRepository: IdentityRepository;
  readonly loginRateLimiter: LoginRateLimiter;
  readonly distributedRateLimiter: DistributedLoginRateLimiter;
  readonly sessionProvider: SessionProvider;
  readonly sessionIssuer: SessionIssuer;
  readonly revokeSessionToken: (token: string | undefined) => void;
  readonly audit: AuditSink;
  readonly managePassword: ManagePassword;
  readonly mailer: Mailer;
};

export type CreateServicesOptions = {
  readonly env?: AppEnv;
  readonly prisma?: PrismaClient;
  readonly databaseProbe?: DatabaseProbe;
  readonly sessionProvider?: SessionProvider;
  readonly sessionIssuer?: SessionIssuer;
  readonly identityRepository?: IdentityRepository;
  readonly humanisRepository?: HumanisRepository;
  readonly passwordHasher?: PasswordHasher;
  readonly mailer?: Mailer;
  readonly passwordLifecycle?: PasswordLifecycleStore;
  readonly audit?: AuditSink;
  readonly fieldGateway?: FieldDecisionGateway;
  readonly fieldIntegrationKey?: string;
  readonly fetcher?: typeof fetch;
  /** Jam untuk perhitungan kepatuhan (uji). */
  readonly clock?: () => Date;
};

export function createServices(options: CreateServicesOptions = {}): AppServices {
  const env = options.env ?? loadEnv();
  const prisma = options.prisma;

  const sessionSecret = env.sessionSecret ?? randomBytes(32).toString('base64url');
  const signingKeys = loadRsaSigningMaterial(env.oidcPrivateKeyPem ?? undefined, env.nodeEnv);
  const oidcIssuer = (env.oidcIssuer ?? env.appBaseUrl).replace(/\/$/, '');
  const serviceAudience = env.serviceAudience ?? 'smk-tiara-nusa-services';
  const accountMax = env.loginRateLimitAccountMax ?? 10;
  const ipMax = env.loginRateLimitIpMax ?? 60;
  const windowSeconds = env.loginRateLimitWindowSeconds ?? 300;
  const trustProxy = env.trustProxy ?? false;

  const revocationStore = new InMemorySessionRevocationStore();
  const passwordHasher = options.passwordHasher ?? new ScryptPasswordHasher();
  const identityRepository =
    options.identityRepository ??
    (prisma ? new PrismaIdentityRepository(prisma) : new InMemoryIdentityRepository(passwordHasher));
  const humanisRepository =
    options.humanisRepository ??
    (prisma ? new PrismaHumanisRepository(prisma) : new InMemoryHumanisRepository());

  const baseSessionProvider =
    options.sessionProvider ?? new CookieSessionProvider(sessionSecret, revocationStore);
  const sessionProvider = options.sessionProvider
    ? options.sessionProvider
    : new LiveIdentitySessionProvider(baseSessionProvider, identityRepository);
  const sessionIssuer = options.sessionIssuer ?? new HmacSessionIssuer(sessionSecret);

  const loginRateLimiter = new LoginRateLimiter(accountMax, windowSeconds * 1000);
  const distributedRateLimiter = new DistributedLoginRateLimiter(prisma, {
    accountMaxAttempts: accountMax,
    ipMaxAttempts: ipMax,
    windowSeconds,
    trustProxy,
  });

  const audit = options.audit ?? new LoggingAuditSink();
  const mailer = options.mailer ?? new SmtpMailer(bacaKonfigSmtp());
  const passwordLifecycle =
    options.passwordLifecycle ??
    (prisma
      ? new PrismaPasswordLifecycleStore(prisma)
      : new InMemoryPasswordLifecycleStore(
          identityRepository instanceof InMemoryIdentityRepository
            ? identityRepository
            : ({ replacePasswordHash: () => false } as unknown as InMemoryIdentityRepository),
        ));

  const fieldKey = options.fieldIntegrationKey ?? process.env.FIELD_SIMULATION_KEY;
  const fieldReports =
    env.nodeEnv !== 'production' && fieldKey && fieldKey.length >= 32
      ? new FieldReportService(
          sessionProvider,
          options.fieldGateway ?? new SimulatedFieldGateway(),
          fieldKey,
        )
      : null;

  const oidcProvider = new OidcProviderService(
    oidcIssuer,
    signingKeys,
    sessionProvider,
    identityRepository,
    audit,
    (sid) => revocationStore.isRevoked(sid),
    prisma,
  );

  const fieldIntegrationInbox = new FieldIntegrationInboxService(
    oidcIssuer,
    serviceAudience,
    signingKeys,
    sessionProvider,
    audit,
    {
      SENTRA: env.sentraDecisionCallbackUrl ?? undefined,
    },
    prisma,
    options.fetcher,
  );

  const fieldCompliance = new FieldComplianceService(
    humanisRepository,
    fieldIntegrationInbox,
    sessionProvider,
    audit,
    {
      sourceMap: parseFieldSourceMap(env.fieldSourceMapJson ?? undefined, DEFAULT_FIELD_SOURCE_MAP),
      startMonth: env.complianceStartMonth ?? null,
      reminderStartDay: env.reportReminderStartDay ?? 20,
    },
    prisma,
    options.clock,
  );

  const checkHealth = new CheckHealth({
    service: 'humanis-insight',
    version: APP_VERSION,
    ...(options.databaseProbe ? { databaseProbe: options.databaseProbe } : {}),
  });

  const profilePhotos = new ProfilePhotoService(sessionProvider, audit, prisma);
  const strukturSekolah = new StrukturSekolahService(
    identityRepository,
    profilePhotos,
    fieldIntegrationInbox,
  );

  return {
    env,
    checkHealth,
    authorizeModuleAccess: new AuthorizeModuleAccess(sessionProvider, audit),
    listAccessibleModules: new ListAccessibleModules(sessionProvider),
    listReportingPeriods: new ListReportingPeriods(),
    authenticateSso: new AuthenticateSso(identityRepository, passwordHasher, sessionIssuer, audit),
    manageRbac: new ManageRbac(sessionProvider, identityRepository, passwordHasher, audit),
    managePassword: new ManagePassword(sessionProvider, identityRepository, passwordHasher, passwordLifecycle, mailer, audit, env.appBaseUrl),
    mailer,
    humanisService: new HumanisService(
      sessionProvider,
      humanisRepository,
      identityRepository,
      audit,
    ),
    humanisRepository,
    fieldReports,
    fieldIntegrationInbox,
    fieldCompliance,
    profilePhotos,
    strukturSekolah,
    oidcProvider,
    signingKeys,
    identityRepository,
    loginRateLimiter,
    distributedRateLimiter,
    sessionProvider,
    sessionIssuer,
    revokeSessionToken: (token: string | undefined) => {
      const payload = verifySessionToken(token, sessionSecret);
      if (payload) {
        revocationStore.revoke(payload.sid, payload.exp * 1000);
      }
    },
    audit,
  };
}
