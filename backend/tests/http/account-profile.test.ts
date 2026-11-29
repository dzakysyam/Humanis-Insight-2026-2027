import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/interface/http/composition-root';
import { createAccountController } from '../../src/interface/http/controllers/account.controller';
import { createAuthController } from '../../src/interface/http/controllers/auth.controller';
import { withErrorHandling } from '../../src/interface/http/responses/error-handler';
import { DEMO_SSO_PASSWORD } from '../../src/infrastructure/auth/in-memory-identity-repository';

function createTestEnv() {
  return {
    nodeEnv: 'test' as const,
    appBaseUrl: 'http://localhost:3000',
    sessionSecret: 'test-secret-minimum-32-characters-long-ok',
    sessionTtlSeconds: 3600,
    devSessionHarnessEnabled: false,
    databaseUrl: null,
  };
}

async function loginAs(
  services: ReturnType<typeof createServices>,
  identifier: string,
): Promise<string> {
  const auth = createAuthController(services);
  const res = await withErrorHandling((req: Request) => auth.login(req))(
    new Request('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
      },
      body: JSON.stringify({ identifier, password: DEMO_SSO_PASSWORD }),
    }),
  );
  expect(res.status).toBe(200);
  const cookie = res.headers.get('set-cookie');
  expect(cookie).toBeTruthy();
  return cookie!.split(';')[0]!;
}

describe('pengaturan akun pribadi (/api/v1/account/me)', () => {
  it('menolak akses tanpa sesi dengan 401', async () => {
    const services = createServices({ env: createTestEnv() });
    const controller = createAccountController(services);

    const res = await withErrorHandling((req: Request) => controller.getMe(req))(
      new Request('http://localhost:3000/api/v1/account/me'),
    );
    expect(res.status).toBe(401);
  });

  it('mengizinkan pengguna (termasuk Siswa) memperbarui nama, ID, dan kontak miliknya sendiri serta menerbitkan sesi baru', async () => {
    const services = createServices({ env: createTestEnv() });
    const controller = createAccountController(services);
    const cookie = await loginAs(services, '9000000001');

    const updateRes = await withErrorHandling((req: Request) => controller.updateMe(req))(
      new Request('http://localhost:3000/api/v1/account/me', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          cookie,
        },
        body: JSON.stringify({
          displayName: 'Siswa Demo Terbarui',
          identifier: '9000000099',
          email: 'siswa.baru@example.sch.id',
          phone: '0811-0000-9999',
          positionTitle: 'Siswa Kelas XI',
        }),
      }),
    );

    expect(updateRes.status).toBe(200);
    const refreshedCookie = updateRes.headers.get('set-cookie');
    expect(refreshedCookie).toContain('HttpOnly');

    const body = (await updateRes.json()) as {
      data: { profile: { displayName: string; identifier: string; email: string } };
    };
    expect(body.data.profile.displayName).toBe('Siswa Demo Terbarui');
    expect(body.data.profile.identifier).toBe('9000000099');
    expect(body.data.profile.email).toBe('siswa.baru@example.sch.id');
  });

  it('menolak penggantian ID yang sudah dipakai akun lain', async () => {
    const services = createServices({ env: createTestEnv() });
    const controller = createAccountController(services);
    const cookie = await loginAs(services, '9000000000000004'); // Guru

    const conflictRes = await withErrorHandling((req: Request) => controller.updateMe(req))(
      new Request('http://localhost:3000/api/v1/account/me', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          cookie,
        },
        body: JSON.stringify({
          displayName: 'Demo Guru',
          identifier: '9000000000000001', // milik Kepala Sekolah
          email: 'guru.demo@example.sch.id',
          phone: '(021) 0000-0004',
          positionTitle: 'Guru',
        }),
      }),
    );

    expect(conflictRes.status).toBe(400);
  });
});
