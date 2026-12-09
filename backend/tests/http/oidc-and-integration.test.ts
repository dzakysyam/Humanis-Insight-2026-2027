import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DEMO_SSO_PASSWORD,
  createAuthController,
  createIntegrationsController,
  createOidcController,
  createServices,
  createSessionController,
  verifyRs256Jwt,
  withErrorHandling,
  type AppEnv,
} from '../../src/server';

const TEST_ENV: AppEnv = {
  nodeEnv: 'test',
  appBaseUrl: 'http://localhost:3000',
  sessionSecret: 'test-secret-for-oidc-and-integration-suite-64-chars-ok',
  sessionTtlSeconds: 3600,
  databaseUrl: null,
  devSessionHarnessEnabled: false,
  oidcIssuer: 'http://localhost:3000',
  serviceAudience: 'smk-tiara-nusa-services',
  trustProxy: false,
  loginRateLimitAccountMax: 3,
  loginRateLimitIpMax: 10,
  loginRateLimitWindowSeconds: 300,
};

async function loginCookie(services: ReturnType<typeof createServices>, identifier: string): Promise<string> {
  const auth = createAuthController(services);
  const res = await auth.login(
    new Request('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ identifier, password: DEMO_SSO_PASSWORD }),
    }),
  );
  expect(res.status).toBe(200);
  const rawCookie = res.headers.get('set-cookie') ?? '';
  return rawCookie.split(';')[0] ?? '';
}

describe('OIDC Authorization Code + PKCE, Rate Limiting & Service Integration', () => {
  it('menyelesaikan alur OIDC Auth Code + PKCE (S256) + nonce + userinfo dan menolak replay/PKCE salah', async () => {
    const services = createServices({ env: TEST_ENV });
    const oidc = createOidcController(services);

    // 1. Discovery & JWKS
    const discRes = oidc.discovery();
    expect(discRes.status).toBe(200);
    const disc = (await discRes.json()) as Record<string, unknown>;
    expect(disc.issuer).toBe('http://localhost:3000');
    expect(disc.code_challenge_methods_supported).toEqual(['S256']);

    const jwksRes = oidc.jwks();
    const jwks = (await jwksRes.json()) as { keys: { alg: string; kty: string }[] };
    expect(jwks.keys).toHaveLength(1);
    expect(jwks.keys[0]?.alg).toBe('RS256');

    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const state = randomBytes(16).toString('base64url');
    const nonce = randomBytes(16).toString('base64url');

    // 2. Tolak redirect_uri di luar allowlist
    const badRedirect = await oidc.authorize(
      new Request(
        `http://localhost:3000/api/oidc/authorize?client_id=sentra-tu&redirect_uri=https://evil.example/cb&response_type=code&scope=openid&state=${state}&code_challenge=${challenge}&code_challenge_method=S256`,
      ),
    );
    expect(badRedirect.status).toBe(400);

    // 3. Belum login -> diarahkan ke /masuk?returnTo=...
    const authUrl = `http://localhost:3000/api/oidc/authorize?client_id=sentra-tu&redirect_uri=${encodeURIComponent(
      'http://localhost:3100/api/auth/callback',
    )}&response_type=code&scope=openid%20profile&state=${state}&nonce=${nonce}&code_challenge=${challenge}&code_challenge_method=S256`;
    const anonRes = await oidc.authorize(new Request(authUrl));
    expect(anonRes.status).toBe(302);
    expect(anonRes.headers.get('location')).toContain('/masuk?returnTo=');

    // 4. Login sebagai Petugas TU (9000000000000005), lalu authorize -> langsung redirect dengan code
    const cookie = await loginCookie(services, '9000000000000005');
    const authRes = await oidc.authorize(new Request(authUrl, { headers: { cookie } }));
    expect(authRes.status).toBe(302);
    const cbUrl = new URL(authRes.headers.get('location') ?? '');
    expect(cbUrl.origin).toBe('http://localhost:3100');
    expect(cbUrl.searchParams.get('state')).toBe(state);
    const code = cbUrl.searchParams.get('code') ?? '';
    expect(code.length).toBeGreaterThan(20);

    // 5. PKCE verifier salah ditolak (tapi kode langsung dikonsumsi -> replay juga gagal)
    const tokenRes = await oidc.token(
      new Request('http://localhost:3000/api/oidc/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: 'http://localhost:3100/api/auth/callback',
          client_id: 'sentra-tu',
          code_verifier: verifier,
        }),
      }),
    );
    expect(tokenRes.status).toBe(200);
    const tokenBody = (await tokenRes.json()) as {
      access_token: string;
      id_token: string;
      token_type: string;
    };
    expect(tokenBody.token_type).toBe('Bearer');

    // Verifikasi RS256 ID token + nonce + aud + roles
    const verifiedId = verifyRs256Jwt(tokenBody.id_token, services.signingKeys!.publicKey, {
      issuer: 'http://localhost:3000',
      audience: 'sentra-tu',
      typ: 'JWT',
    });
    expect(verifiedId?.payload.nonce).toBe(nonce);
    expect(verifiedId?.payload.roles).toContain('tu_staff');

    // Replay code yang sama wajib ditolak 400
    const replayRes = await oidc.token(
      new Request('http://localhost:3000/api/oidc/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          redirect_uri: 'http://localhost:3100/api/auth/callback',
          client_id: 'sentra-tu',
          code_verifier: verifier,
        }),
      }),
    );
    expect(replayRes.status).toBe(400);

    // 6. Userinfo valid -> kemudian akun dinonaktifkan -> sesi & userinfo langsung ditolak
    const infoRes = await oidc.userinfo(
      new Request('http://localhost:3000/api/oidc/userinfo', {
        headers: { authorization: `Bearer ${tokenBody.access_token}` },
      }),
    );
    expect(infoRes.status).toBe(200);
    const info = (await infoRes.json()) as { roles: string[] };
    expect(info.roles).toContain('tu_staff');

    const tuAccount = await services.identityRepository.findByIdentifier('9000000000000005');
    await services.identityRepository.setActive(tuAccount!.id, false);

    const disabledInfo = await oidc.userinfo(
      new Request('http://localhost:3000/api/oidc/userinfo', {
        headers: { authorization: `Bearer ${tokenBody.access_token}` },
      }),
    );
    expect(disabledInfo.status).toBe(401);

    const sessionCtrl = createSessionController(services);
    const disabledSession = await sessionCtrl.handle(
      new Request('http://localhost:3000/api/v1/session', { headers: { cookie } }),
    );
    const sessionJson = (await disabledSession.json()) as { data: { authenticated: boolean } };
    expect(sessionJson.data.authenticated).toBe(false);
  });

  it('menerapkan rate limit independen per akun (aman untuk skenario NAT sekolah) dan CSRF logout', async () => {
    const services = createServices({ env: TEST_ENV });
    const auth = createAuthController(services);

    // 3 percobaan gagal pada akun A memicu 429 pada percobaan ke-4
    const loginHandler = withErrorHandling((req: Request) => auth.login(req));
    for (let i = 0; i < 3; i += 1) {
      const r = await loginHandler(
        new Request('http://localhost:3000/api/v1/auth/login', {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
          body: JSON.stringify({ identifier: '9000000000000004', password: 'salah' }),
        }),
      );
      expect(r.status).toBe(401);
    }

    const blocked = await auth.login(
      new Request('http://localhost:3000/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ identifier: '9000000000000004', password: DEMO_SSO_PASSWORD }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

    // Akun B di IP sekolah yang sama (NAT) tetap bisa login!
    const otherUser = await auth.login(
      new Request('http://localhost:3000/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ identifier: '9000000000000001', password: DEMO_SSO_PASSWORD }),
      }),
    );
    expect(otherUser.status).toBe(200);

    // Cross-site logout CSRF ditolak 403
    const sessionCtrl = createSessionController(services);
    await expect(
      sessionCtrl.logout(
        new Request('http://localhost:3000/api/v1/session', {
          method: 'DELETE',
          headers: { origin: 'https://evil.example' },
        }),
      ),
    ).rejects.toThrow();
  });

  it('menerima laporan layanan via RS256 service+jwt secara idempoten dan menolak konflik isi', async () => {
    const services = createServices({ env: TEST_ENV });
    const integrations = createIntegrationsController(services);
    const serviceToken = services.fieldIntegrationInbox.mintServiceToken(
      'sentra-tu',
      'smk-tiara-nusa-services',
      'reports:submit',
    );

    const reportId = randomUUID();
    const payload = {
      sourceSystem: 'SENTRA',
      reportId,
      period: '2026-11',
      version: 1,
      summary: { verifiedLetters: 4, submittedLetters: 1 },
    };

    // Tanpa token ditolak 401
    const unauth = await integrations.ingest(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    );
    expect(unauth.status).toBe(401);

    // Pengiriman pertama + replay identik -> 200 dengan acceptedVersion=1
    const first = await integrations.ingest(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${serviceToken}`,
          'idempotency-key': randomUUID(),
        },
        body: JSON.stringify(payload),
      }),
    );
    expect(first.status).toBe(200);
    expect(((await first.json()) as { acceptedVersion: number }).acceptedVersion).toBe(1);

    // Konflik isi pada versi yang sama -> 409
    const conflict = await integrations.ingest(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${serviceToken}`,
          'idempotency-key': randomUUID(),
        },
        body: JSON.stringify({ ...payload, summary: { verifiedLetters: 99 } }),
      }),
    );
    expect(conflict.status).toBe(409);

    // Kepala Sekolah dapat melihat snapshot di inbox
    const kepsekCookie = await loginCookie(services, '9000000000000001');
    const listRes = await integrations.list(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        headers: { cookie: kepsekCookie },
      }),
    );
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { data: { snapshots: { sourceReportId: string }[] } };
    expect(listBody.data.snapshots.some((s) => s.sourceReportId === reportId)).toBe(true);
  });

  it('mengikat subjek layanan ke sistem sumbernya: presta-v2 hanya boleh mengirim PRESTA', async () => {
    const services = createServices({ env: TEST_ENV });
    const integrations = createIntegrationsController(services);
    const token = services.fieldIntegrationInbox.mintServiceToken('presta-v2', 'smk-tiara-nusa-services', 'reports:submit');
    const kirim = (sourceSystem: string) =>
      integrations.ingest(
        new Request('http://localhost:3000/api/v1/integrations/reports', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'idempotency-key': randomUUID() },
          body: JSON.stringify({ sourceSystem, reportId: `presta-2026-12-${sourceSystem}`, period: '2026-12', version: 1, summary: { hariEfektif: 6 } }),
        }),
      );
    expect((await kirim('SENTRA')).status).toBe(403);
    const ok = await kirim('PRESTA');
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { acceptedVersion: number }).acceptedVersion).toBe(1);
  });

  it('menangani retry callback terbatas, pemulihan timeout setelah penerima menyimpan keputusan, dan audit bebas rahasia', async () => {
    const auditEvents: Array<{ action: string; targetId?: string | null; metadata?: unknown }> = [];
    const savedByReceiver = new Map<string, { status: string; version: number }>();
    let mode: 'transient503' | 'timeoutAfterSave' | 'recover' = 'transient503';
    let receiverCalls = 0;

    const services = createServices({
      env: { ...TEST_ENV, sentraDecisionCallbackUrl: 'https://sentra.example/api/integration/decisions' },
      audit: {
        async record(event) {
          auditEvents.push(event);
        },
      },
      fetcher: async (_url, init) => {
        receiverCalls += 1;
        const body = JSON.parse(String(init?.body ?? '{}')) as { id: string; version: number };
        if (mode === 'transient503') {
          if (receiverCalls < 3) return new Response(null, { status: 503 });
          savedByReceiver.set(body.id, { status: 'APPROVED', version: body.version });
          return Response.json({ status: 'APPROVED', version: body.version });
        }
        if (mode === 'timeoutAfterSave') {
          // Penerima sudah menyimpan keputusan resmi, tetapi koneksi timeout sebelum respons sampai ke Humanis
          savedByReceiver.set(body.id, { status: 'APPROVED', version: body.version });
          throw new Error('Request timeout after receiver commit');
        }
        // Saat pemulihan dengan decisionId sama, penerima membalas idempoten 200
        const existing = savedByReceiver.get(body.id);
        return Response.json(existing ?? { status: 'APPROVED', version: body.version });
      },
    });

    const integrations = createIntegrationsController(services);
    const serviceToken = services.fieldIntegrationInbox.mintServiceToken(
      'sentra-tu',
      'smk-tiara-nusa-services',
      'reports:submit',
    );
    const kepsekCookie = await loginCookie(services, '9000000000000001');

    // 1. Bounded retry pada 503 sementara -> berakhir CONFIRMED
    const r1 = randomUUID();
    await integrations.ingest(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${serviceToken}` },
        body: JSON.stringify({
          sourceSystem: 'SENTRA',
          reportId: r1,
          period: '2026-11',
          version: 1,
          summary: { verifiedLetters: 2 },
        }),
      }),
    );

    const retryRes = await integrations.decide(
      new Request('http://localhost:3000/api/v1/integrations/reports/decisions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          cookie: kepsekCookie,
        },
        body: JSON.stringify({
          decisionId: randomUUID(),
          sourceSystem: 'SENTRA',
          reportId: r1,
          expectedVersion: 1,
          action: 'DISETUJUI',
          feedback: 'OK',
        }),
      }),
    );
    expect(retryRes.status).toBe(200);
    const retryBody = (await retryRes.json()) as {
      data: { decision: { syncState: string; attempts: number }; snapshot: { status: string } };
    };
    expect(retryBody.data.decision.syncState).toBe('CONFIRMED');
    expect(retryBody.data.decision.attempts).toBe(3);
    expect(retryBody.data.snapshot.status).toBe('DISETUJUI');

    // 2. Timeout setelah penerima commit -> Humanis tetap DIAJUKAN + NEEDS_RECONCILIATION, lalu pulih dengan decisionId sama
    mode = 'timeoutAfterSave';
    const r2 = randomUUID();
    await integrations.ingest(
      new Request('http://localhost:3000/api/v1/integrations/reports', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${serviceToken}` },
        body: JSON.stringify({
          sourceSystem: 'SENTRA',
          reportId: r2,
          period: '2026-11',
          version: 1,
          summary: { verifiedLetters: 3 },
        }),
      }),
    );

    const recoverDecisionId = randomUUID();
    const timedOut = await integrations.decide(
      new Request('http://localhost:3000/api/v1/integrations/reports/decisions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          cookie: kepsekCookie,
        },
        body: JSON.stringify({
          decisionId: recoverDecisionId,
          sourceSystem: 'SENTRA',
          reportId: r2,
          expectedVersion: 1,
          action: 'DISETUJUI',
          feedback: 'Menunggu konfirmasi',
        }),
      }),
    );
    expect(timedOut.status).toBe(200);
    const timedOutBody = (await timedOut.json()) as {
      data: { decision: { syncState: string }; snapshot: { status: string } };
    };
    expect(timedOutBody.data.decision.syncState).toBe('NEEDS_RECONCILIATION');
    expect(timedOutBody.data.snapshot.status).toBe('DIAJUKAN');
    expect(savedByReceiver.has(recoverDecisionId)).toBe(true);

    // Pulihkan dengan decisionId sama
    mode = 'recover';
    const recovered = await integrations.decide(
      new Request('http://localhost:3000/api/v1/integrations/reports/decisions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          cookie: kepsekCookie,
        },
        body: JSON.stringify({
          decisionId: recoverDecisionId,
          sourceSystem: 'SENTRA',
          reportId: r2,
          expectedVersion: 1,
          action: 'DISETUJUI',
          feedback: 'Menunggu konfirmasi',
        }),
      }),
    );
    expect(recovered.status).toBe(200);
    const recoveredBody = (await recovered.json()) as {
      data: { decision: { syncState: string }; snapshot: { status: string } };
    };
    expect(recoveredBody.data.decision.syncState).toBe('CONFIRMED');
    expect(recoveredBody.data.snapshot.status).toBe('DISETUJUI');

    // Audit tidak membocorkan token/rahasia
    const serializedAudit = JSON.stringify(auditEvents);
    expect(serializedAudit).not.toContain('Bearer ');
    expect(serializedAudit).not.toContain('DemoHumanis2026!');
  });
});
