import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SessionProvider } from '../../application/authorization/ports/session-port';
import type { AuditSink } from '../../application/authorization/ports/audit-port';
import type {
  AccountRecord,
  IdentityRepository,
} from '../../application/identity/ports/identity-repository-port';
import type { PrismaClient } from '../persistence/generated/prisma/client';
import {
  signRs256Jwt,
  verifyRs256Jwt,
  type RsaSigningMaterial,
} from './rsa-keypair';

export type OidcClientRecord = {
  readonly clientId: string;
  readonly clientName: string;
  readonly redirectUris: readonly string[];
  readonly postLogoutUris: readonly string[];
  readonly allowedScopes: readonly string[];
  readonly isActive: boolean;
};

type StoredAuthCode = {
  readonly codeHash: string;
  readonly clientId: string;
  readonly userId: string;
  readonly redirectUri: string;
  readonly scope: string;
  readonly codeChallenge: string;
  readonly codeChallengeMethod: string;
  readonly nonce: string | null;
  readonly sid: string;
  readonly expiresAt: Date;
  consumedAt: Date | null;
};

const DEFAULT_DEV_CLIENTS: readonly OidcClientRecord[] = [
  {
    clientId: 'sentra-tu',
    clientName: 'SENTRA Tata Usaha SMK Tiara Nusa One',
    redirectUris: ['http://localhost:3100/api/auth/callback'],
    postLogoutUris: ['http://localhost:3100', 'http://localhost:3100/'],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'tracer-study',
    clientName: 'Tracer Study SMK Tiara Nusa One',
    redirectUris: ['http://localhost:3200/api/v1/auth/callback'],
    postLogoutUris: ['http://localhost:3200', 'http://localhost:3200/'],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'epoint-app',
    clientName: 'E-Point SMK Tiara Nusa One',
    redirectUris: [
      'http://localhost:3202/api/auth/callback',
      'http://localhost:3301/api/auth/callback',
    ],
    postLogoutUris: [
      'http://localhost:3202',
      'http://localhost:3202/',
      'http://localhost:3301',
      'http://localhost:3301/',
    ],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'presta-app',
    clientName: 'Presta SMK Tiara Nusa One',
    redirectUris: ['http://localhost:3302/api/auth/callback'],
    postLogoutUris: ['http://localhost:3302', 'http://localhost:3302/'],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'riasec-app',
    clientName: 'RIASEC SMK Tiara Nusa One',
    redirectUris: [
      'http://localhost:3203/api/auth/callback',
      'http://localhost:3303/api/auth/callback',
      'https://riasec-smktn.vercel.app/api/auth/callback',
    ],
    postLogoutUris: [
      'http://localhost:3203',
      'http://localhost:3203/',
      'http://localhost:3303',
      'http://localhost:3303/',
      'https://riasec-smktn.vercel.app',
      'https://riasec-smktn.vercel.app/',
    ],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'eraport-app',
    clientName: 'E-Raport SMK Tiara Nusa One',
    redirectUris: ['http://localhost:3304/api/auth/callback'],
    postLogoutUris: ['http://localhost:3304', 'http://localhost:3304/'],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
  {
    clientId: 'spmb-app',
    clientName: 'SPMB SMK Tiara Nusa One',
    redirectUris: ['http://localhost:3305/api/auth/callback'],
    postLogoutUris: ['http://localhost:3305', 'http://localhost:3305/'],
    allowedScopes: ['openid', 'profile'],
    isActive: true,
  },
];

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function sha256Base64Url(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

/**
 * Pemetaan role kanonis Humanis ke klaim role lintas aplikasi bidang (termasuk SENTRA).
 * Verifikator TU dibedakan secara eksplisit agar pemisahan tugas (SoD) terjaga.
 */
export function mapAccountToOidcRoles(account: AccountRecord): readonly string[] {
  const mapped = new Set<string>(account.roles);
  if (account.roles.includes('KEPALA_SEKOLAH')) {
    mapped.add('principal');
  }
  if (account.roles.includes('TATA_USAHA')) {
    const isVerifier =
      account.identifier === '9000000000000006' ||
      account.displayName.toLowerCase().includes('pemeriksa') ||
      account.displayName.toLowerCase().includes('verifikator');
    mapped.add(isVerifier ? 'tu_verifier' : 'tu_staff');
  }
  return [...mapped];
}

export class OidcProviderError extends Error {
  constructor(
    readonly status: number,
    readonly oidcError: string,
    readonly description: string,
  ) {
    super(description);
  }
}

function envOriginCallbacks(clientId: string): { redirectUris: string[]; postLogoutUris: string[] } {
  const map: Record<string, { envs: (string | undefined)[]; callbackPath: string }> = {
    'sentra-tu': { envs: [process.env.SENTRA_APP_URL], callbackPath: '/api/auth/callback' },
    'tracer-study': {
      envs: [process.env.TRACER_APP_URL, process.env.TRACER_STUDY_PUBLIC_URL],
      callbackPath: '/api/v1/auth/callback',
    },
    'epoint-app': { envs: [process.env.EPOINT_APP_URL], callbackPath: '/api/auth/callback' },
    'presta-app': {
      envs: [process.env.PRESTA_APP_URL, process.env.PRESTA_PUBLIC_URL],
      callbackPath: '/api/auth/callback',
    },
    'riasec-app': { envs: [process.env.RIASEC_APP_URL], callbackPath: '/api/auth/callback' },
    'eraport-app': { envs: [process.env.ERAPORT_APP_URL], callbackPath: '/api/auth/callback' },
    'spmb-app': { envs: [process.env.SPMB_APP_URL], callbackPath: '/api/auth/callback' },
  };
  const entry = map[clientId];
  if (!entry) return { redirectUris: [], postLogoutUris: [] };
  const redirectUris: string[] = [];
  const postLogoutUris: string[] = [];
  for (const raw of entry.envs) {
    const trimmed = raw?.trim();
    if (!trimmed) continue;
    try {
      const origin = new URL(trimmed).origin;
      redirectUris.push(`${origin}${entry.callbackPath}`);
      postLogoutUris.push(origin, `${origin}/`);
    } catch {
      // Abaikan URL env yang tidak valid.
    }
  }
  return { redirectUris, postLogoutUris };
}

function mergeEnvClientUris(client: OidcClientRecord): OidcClientRecord {
  const extra = envOriginCallbacks(client.clientId);
  if (extra.redirectUris.length === 0 && extra.postLogoutUris.length === 0) {
    return client;
  }
  return {
    ...client,
    redirectUris: [...new Set([...client.redirectUris, ...extra.redirectUris])],
    postLogoutUris: [...new Set([...client.postLogoutUris, ...extra.postLogoutUris])],
  };
}

export class OidcProviderService {
  private readonly memoryCodes = new Map<string, StoredAuthCode>();

  constructor(
    private readonly issuer: string,
    private readonly keys: RsaSigningMaterial | null,
    private readonly sessionProvider: SessionProvider,
    private readonly identityRepository: IdentityRepository,
    private readonly audit: AuditSink,
    private readonly isSidRevoked: (sid: string) => Promise<boolean> | boolean,
    private readonly prisma?: PrismaClient,
    private readonly extraClients: readonly OidcClientRecord[] = DEFAULT_DEV_CLIENTS,
  ) {}

  private requireKeys(): RsaSigningMaterial {
    if (!this.keys) {
      throw new OidcProviderError(
        503,
        'temporarily_unavailable',
        'Kunci OIDC (OIDC_PRIVATE_KEY_PEM) belum dikonfigurasi pada produksi.',
      );
    }
    return this.keys;
  }

  getDiscoveryDocument() {
    const base = this.issuer.replace(/\/$/, '');
    return {
      issuer: base,
      authorization_endpoint: `${base}/api/oidc/authorize`,
      token_endpoint: `${base}/api/oidc/token`,
      userinfo_endpoint: `${base}/api/oidc/userinfo`,
      jwks_uri: `${base}/api/oidc/jwks`,
      end_session_endpoint: `${base}/api/oidc/logout`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      grant_types_supported: ['authorization_code'],
      code_challenge_methods_supported: ['S256'],
      scopes_supported: ['openid', 'profile'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      claims_supported: ['sub', 'name', 'nip', 'preferred_username', 'roles', 'studentId', 'nonce', 'sid'],
    };
  }

  getJwks() {
    return { keys: this.keys ? [this.keys.publicJwk] : [] };
  }

  async findClient(clientId: string): Promise<OidcClientRecord | null> {
    if (this.prisma) {
      const row = await this.prisma.oidcClient.findUnique({ where: { clientId } });
      if (row && row.isActive) {
        return mergeEnvClientUris({
          clientId: row.clientId,
          clientName: row.clientName,
          redirectUris: Array.isArray(row.redirectUris) ? (row.redirectUris as string[]) : [],
          postLogoutUris: Array.isArray(row.postLogoutUris) ? (row.postLogoutUris as string[]) : [],
          allowedScopes: Array.isArray(row.allowedScopes) ? (row.allowedScopes as string[]) : ['openid', 'profile'],
          isActive: row.isActive,
        });
      }
    }
    const found = this.extraClients.find((c) => c.clientId === clientId && c.isActive) ?? null;
    return found ? mergeEnvClientUris(found) : null;
  }

  async authorize(
    params: URLSearchParams,
    sessionToken: string | undefined,
    authorizePathWithQuery: string,
  ): Promise<
    | { readonly kind: 'login'; readonly loginUrl: string }
    | { readonly kind: 'redirect'; readonly redirectUrl: string }
  > {
    const clientId = params.get('client_id')?.trim() ?? '';
    const redirectUri = params.get('redirect_uri')?.trim() ?? '';
    const responseType = params.get('response_type')?.trim() ?? '';
    const scope = params.get('scope')?.trim() ?? 'openid';
    const state = params.get('state')?.trim() ?? '';
    const nonce = params.get('nonce')?.trim() || null;
    const codeChallenge = params.get('code_challenge')?.trim() ?? '';
    const codeChallengeMethod = params.get('code_challenge_method')?.trim() ?? '';

    const client = await this.findClient(clientId);
    if (!client) {
      throw new OidcProviderError(400, 'invalid_client', 'Client OIDC tidak terdaftar.');
    }
    if (!client.redirectUris.includes(redirectUri)) {
      throw new OidcProviderError(400, 'invalid_redirect_uri', 'Redirect URI tidak masuk allowlist.');
    }
    if (responseType !== 'code') {
      throw new OidcProviderError(400, 'unsupported_response_type', 'Hanya response_type=code yang didukung.');
    }
    if (!state || state.length < 8) {
      throw new OidcProviderError(400, 'invalid_request', 'Parameter state wajib diisi.');
    }
    if (codeChallengeMethod !== 'S256' || codeChallenge.length < 32) {
      throw new OidcProviderError(400, 'invalid_request', 'PKCE S256 wajib digunakan.');
    }
    const requestedScopes = scope.split(/\s+/).filter(Boolean);
    if (!requestedScopes.includes('openid')) {
      throw new OidcProviderError(400, 'invalid_scope', 'Scope openid wajib disertakan.');
    }

    const sessionUser = await this.sessionProvider.resolve(sessionToken);
    if (!sessionUser) {
      return {
        kind: 'login',
        loginUrl: `/masuk?returnTo=${encodeURIComponent(authorizePathWithQuery)}`,
      };
    }

    const account = await this.identityRepository.findById(sessionUser.id);
    if (!account || !account.isActive) {
      return {
        kind: 'login',
        loginUrl: `/masuk?returnTo=${encodeURIComponent(authorizePathWithQuery)}`,
      };
    }

    const rawCode = randomBytes(32).toString('base64url');
    const codeHash = sha256Hex(rawCode);
    const expiresAt = new Date(Date.now() + 60_000);
    const sid = `sid-${account.id.slice(0, 8)}-${randomBytes(8).toString('hex')}`;

    if (this.prisma) {
      await this.prisma.oidcAuthorizationCode.create({
        data: {
          codeHash,
          clientId: client.clientId,
          userId: account.id,
          redirectUri,
          scope: requestedScopes.join(' '),
          codeChallenge,
          codeChallengeMethod: 'S256',
          nonce,
          sid,
          expiresAt,
        },
      });
    } else {
      this.memoryCodes.set(codeHash, {
        codeHash,
        clientId: client.clientId,
        userId: account.id,
        redirectUri,
        scope: requestedScopes.join(' '),
        codeChallenge,
        codeChallengeMethod: 'S256',
        nonce,
        sid,
        expiresAt,
        consumedAt: null,
      });
    }

    await this.audit.record({
      actorUserId: account.id,
      actorLabel: account.displayName,
      action: 'oidc.authorize_issued',
      targetType: 'oidc_client',
      targetId: client.clientId,
      requestId: null,
    });

    const dest = new URL(redirectUri);
    dest.searchParams.set('code', rawCode);
    dest.searchParams.set('state', state);
    return { kind: 'redirect', redirectUrl: dest.toString() };
  }

  async exchangeCode(params: URLSearchParams, basicClientId?: string) {
    const grantType = params.get('grant_type');
    if (grantType !== 'authorization_code') {
      throw new OidcProviderError(400, 'unsupported_grant_type', 'Hanya authorization_code yang didukung.');
    }

    const code = params.get('code')?.trim() ?? '';
    const redirectUri = params.get('redirect_uri')?.trim() ?? '';
    const clientId = (params.get('client_id')?.trim() || basicClientId || '').trim();
    const codeVerifier = params.get('code_verifier')?.trim() ?? '';

    if (!code || !redirectUri || !clientId || !codeVerifier) {
      throw new OidcProviderError(400, 'invalid_request', 'Parameter penukaran kode tidak lengkap.');
    }

    const codeHash = sha256Hex(code);
    let stored: StoredAuthCode | null = null;

    if (this.prisma) {
      const found = await this.prisma.oidcAuthorizationCode.findUnique({ where: { codeHash } });
      if (found) {
        if (found.consumedAt) {
          throw new OidcProviderError(400, 'invalid_grant', 'Kode otorisasi sudah digunakan.');
        }
        const updated = await this.prisma.oidcAuthorizationCode.updateMany({
          where: { codeHash, consumedAt: null },
          data: { consumedAt: new Date() },
        });
        if (updated.count === 0) {
          throw new OidcProviderError(400, 'invalid_grant', 'Kode otorisasi sudah digunakan.');
        }
        stored = { ...found, consumedAt: new Date() };
      }
    } else {
      const found = this.memoryCodes.get(codeHash);
      if (found) {
        if (found.consumedAt) {
          throw new OidcProviderError(400, 'invalid_grant', 'Kode otorisasi sudah digunakan.');
        }
        found.consumedAt = new Date();
        stored = found;
      }
    }

    if (!stored || stored.expiresAt.getTime() <= Date.now()) {
      throw new OidcProviderError(400, 'invalid_grant', 'Kode otorisasi tidak valid atau kedaluwarsa.');
    }
    if (stored.clientId !== clientId || stored.redirectUri !== redirectUri) {
      throw new OidcProviderError(400, 'invalid_grant', 'Client atau redirect URI tidak cocok.');
    }

    const computedChallenge = Buffer.from(sha256Base64Url(codeVerifier));
    const expectedChallenge = Buffer.from(stored.codeChallenge);
    if (
      computedChallenge.length !== expectedChallenge.length ||
      !timingSafeEqual(computedChallenge, expectedChallenge)
    ) {
      throw new OidcProviderError(400, 'invalid_grant', 'Verifikasi PKCE gagal.');
    }

    const account = await this.identityRepository.findById(stored.userId);
    if (!account || !account.isActive) {
      throw new OidcProviderError(400, 'invalid_grant', 'Akun tidak aktif.');
    }

    const now = Math.floor(Date.now() / 1000);
    const ttl = 3600;
    const issuer = this.issuer.replace(/\/$/, '');
    const roles = mapAccountToOidcRoles(account);

    const keys = this.requireKeys();
    const idToken = signRs256Jwt(
      {
        iss: issuer,
        sub: account.ssoSubject,
        aud: clientId,
        exp: now + ttl,
        iat: now,
        ...(stored.nonce ? { nonce: stored.nonce } : {}),
        sid: stored.sid,
        name: account.displayName,
        nip: account.identifier,
        preferred_username: account.username ?? account.identifier,
        roles,
        ...(account.studentId ? { studentId: account.studentId } : {}),
      },
      keys,
      'JWT',
    );

    const accessToken = signRs256Jwt(
      {
        iss: issuer,
        sub: account.ssoSubject,
        uid: account.id,
        aud: issuer,
        client_id: clientId,
        scope: stored.scope,
        sid: stored.sid,
        exp: now + ttl,
        iat: now,
      },
      keys,
      'at+jwt',
    );

    await this.audit.record({
      actorUserId: account.id,
      actorLabel: account.displayName,
      action: 'oidc.token_issued',
      targetType: 'oidc_client',
      targetId: clientId,
      requestId: null,
    });

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ttl,
      id_token: idToken,
      scope: stored.scope,
    };
  }

  async userinfo(bearerToken: string | null) {
    if (!bearerToken) {
      throw new OidcProviderError(401, 'invalid_token', 'Token akses diperlukan.');
    }
    const issuer = this.issuer.replace(/\/$/, '');
    const keys = this.requireKeys();
    const verified = verifyRs256Jwt(bearerToken, keys.publicKey, {
      issuer,
      audience: issuer,
      typ: 'at+jwt',
    });
    if (!verified || typeof verified.payload.uid !== 'string') {
      throw new OidcProviderError(401, 'invalid_token', 'Token akses tidak valid atau kedaluwarsa.');
    }
    if (typeof verified.payload.sid === 'string' && (await this.isSidRevoked(verified.payload.sid))) {
      throw new OidcProviderError(401, 'invalid_token', 'Sesi telah dicabut.');
    }

    const account = await this.identityRepository.findById(verified.payload.uid);
    if (!account || !account.isActive) {
      throw new OidcProviderError(401, 'invalid_token', 'Akun tidak aktif.');
    }

    return {
      sub: account.ssoSubject,
      name: account.displayName,
      nip: account.identifier,
      roles: mapAccountToOidcRoles(account),
      studentId: account.studentId,
      preferred_username: account.username ?? account.identifier,
    };
  }

  async resolvePostLogoutRedirect(candidate: string | null): Promise<string> {
    if (!candidate) return '/masuk';
    const rawClients = this.prisma
      ? (await this.prisma.oidcClient.findMany({ where: { isActive: true } })).map((c) => ({
          clientId: c.clientId,
          postLogoutUris: Array.isArray(c.postLogoutUris) ? (c.postLogoutUris as string[]) : [],
        }))
      : this.extraClients.map((c) => ({ clientId: c.clientId, postLogoutUris: c.postLogoutUris }));

    for (const c of rawClients) {
      const envExtra = envOriginCallbacks(c.clientId).postLogoutUris;
      if (c.postLogoutUris.includes(candidate) || envExtra.includes(candidate)) {
        return candidate;
      }
    }
    return '/masuk';
  }
}
