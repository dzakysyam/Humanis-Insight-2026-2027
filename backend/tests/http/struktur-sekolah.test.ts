import { describe, expect, it } from 'vitest';
import {
  DEMO_SSO_PASSWORD,
  createAuthController,
  createProfilePhotoController,
  createServices,
  createStrukturSekolahController,
  signRs256Jwt,
  type AppEnv,
} from '../../src/server';

const ENV: AppEnv = {
  nodeEnv: 'test',
  appBaseUrl: 'http://localhost:3000',
  sessionSecret: 'test-secret-for-struktur-sekolah-suite-needs-sixty-four-chars-ok',
  sessionTtlSeconds: 3600,
  databaseUrl: null,
  devSessionHarnessEnabled: false,
  oidcIssuer: 'http://localhost:3000',
  serviceAudience: 'smk-tiara-nusa-services',
  trustProxy: false,
  loginRateLimitAccountMax: 5,
  loginRateLimitIpMax: 20,
  loginRateLimitWindowSeconds: 300,
};

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);

function serviceToken(
  services: ReturnType<typeof createServices>,
  subject: string,
  scope: string,
): string {
  const now = Math.floor(Date.now() / 1000);
  return signRs256Jwt(
    {
      iss: 'http://localhost:3000',
      sub: subject,
      aud: 'smk-tiara-nusa-services',
      scope,
      jti: `jti-${subject}-${now}`,
      iat: now,
      exp: now + 120,
    },
    services.signingKeys!,
    'service+jwt',
  );
}

describe('Struktur sekolah publik dan sinkronisasi foto lintas bidang', () => {
  it('mengecualikan siswa, mengurutkan peran, tidak membocorkan NIP/email/ponsel, dan foto publik aman', async () => {
    const services = createServices({ env: ENV });
    const struktur = createStrukturSekolahController(services);
    const photos = createProfilePhotoController(services);

    const listRes = await struktur.list();
    expect(listRes.status).toBe(200);
    const body = (await listRes.json()) as {
      data: {
        members: Array<Record<string, unknown>>;
      };
    };

    const ids = body.data.members.map((m) => m.id);
    expect(ids).toContain('demo-user-kepala-sekolah');
    expect(ids).toContain('demo-user-guru');
    expect(ids).not.toContain('demo-user-siswa-1');
    expect(ids).not.toContain('demo-user-siswa-2');
    expect(ids[0]).toBe('demo-user-kepala-sekolah');

    const serialized = JSON.stringify(body.data.members);
    expect(serialized).not.toContain('9000000000000001');
    expect(serialized).not.toContain('kepala-sekolah.demo@example.sch.id');
    expect(serialized).not.toContain('passwordHash');

    // Siswa mengunggah foto pribadi di Humanis -> tetap tidak tampil di endpoint publik struktur
    const studentLogin = await createAuthController(services).login(
      new Request('http://localhost:3000/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ identifier: '9000000001', password: DEMO_SSO_PASSWORD }),
      }),
    );
    const studentCookie = (studentLogin.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const uploadStudent = await photos.put(
      new Request('http://localhost:3000/api/v1/profil/foto', {
        method: 'PUT',
        headers: { cookie: studentCookie, origin: 'http://localhost:3000' },
        body: WEBP,
      }),
    );
    expect(uploadStudent.status).toBe(200);
    expect((await struktur.photo('demo-user-siswa-1')).status).toBe(404);
    expect((await struktur.photo('tidak-dikenal')).status).toBe(404);
  });

  it('sinkronisasi foto lintas bidang memvalidasi service+jwt, memperbarui foto staf, dan melewati siswa', async () => {
    const services = createServices({ env: ENV });
    const struktur = createStrukturSekolahController(services);

    // Tanpa token -> 401
    const unauth = await struktur.syncPut(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'PUT',
        headers: { 'x-profile-subject': 'sso:nip:9000000000000004' },
        body: WEBP,
      }),
    );
    expect(unauth.status).toBe(401);

    // Scope salah -> 403
    const wrongScope = await struktur.syncPut(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'presta-v2', 'compliance:read')}`,
          'x-profile-subject': 'sso:nip:9000000000000004',
        },
        body: WEBP,
      }),
    );
    expect(wrongScope.status).toBe(403);

    // Subjek layanan tak dikenal -> 403
    const unknownSvc = await struktur.syncPut(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'asing-app', 'profile:sync')}`,
          'x-profile-subject': 'sso:nip:9000000000000004',
        },
        body: WEBP,
      }),
    );
    expect(unknownSvc.status).toBe(403);

    // Sinkronisasi foto staf dari PRESTA -> 200 dan langsung muncul di daftar struktur + foto publik
    const okPut = await struktur.syncPut(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'presta-v2', 'profile:sync')}`,
          'x-profile-subject': 'sso:nip:9000000000000004',
          'content-type': 'image/webp',
        },
        body: WEBP,
      }),
    );
    expect(okPut.status).toBe(200);
    const putJson = (await okPut.json()) as { data: { synced: boolean; photoVersion: number } };
    expect(putJson.data.synced).toBe(true);
    expect(typeof putJson.data.photoVersion).toBe('number');

    const afterPutList = (await (await struktur.list()).json()) as {
      data: { members: Array<{ id: string; image: string }> };
    };
    const guru = afterPutList.data.members.find((m) => m.id === 'demo-user-guru');
    expect(guru?.image).toContain(`/api/v1/publik/struktur-foto/demo-user-guru?v=${putJson.data.photoVersion}`);

    const guruPhoto = await struktur.photo('demo-user-guru');
    expect(guruPhoto.status).toBe(200);
    expect(guruPhoto.headers.get('content-type')).toBe('image/webp');

    // Sinkronisasi hapus foto staf -> kembali 404 dan image kosong
    const okDel = await struktur.syncRemove(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'DELETE',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'sentra-tu', 'profile:sync')}`,
          'x-profile-subject': 'sso:nip:9000000000000004',
        },
      }),
    );
    expect(okDel.status).toBe(200);
    expect((await struktur.photo('demo-user-guru')).status).toBe(404);

    // Subjek siswa ikut tersinkron lintas portal ber-sesi SSO, tetapi tetap tertutup (404) di endpoint publik struktur
    const studentPut = await struktur.syncPut(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'PUT',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'presta-v2', 'profile:sync')}`,
          'x-profile-subject': 'sso:nisn:9000000001',
        },
        body: WEBP,
      }),
    );
    expect(studentPut.status).toBe(200);
    const studentJson = (await studentPut.json()) as { data: { synced: boolean; photoVersion: number | null } };
    expect(studentJson.data.synced).toBe(true);
    expect(typeof studentJson.data.photoVersion).toBe('number');
    expect((await struktur.photo('demo-user-siswa-1')).status).toBe(404);

    // Endpoint syncGet (meta & bytes) mengembalikan foto terbaru lintas bidang
    const studentMeta = await struktur.syncGet(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo?meta=1', {
        method: 'GET',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'tracer-study', 'profile:sync')}`,
          'x-profile-subject': 'sso:nisn:9000000001',
        },
      }),
    );
    expect(studentMeta.status).toBe(200);
    const metaJson = (await studentMeta.json()) as { data: { photoVersion: number | null } };
    expect(metaJson.data.photoVersion).toBe(studentJson.data.photoVersion);

    const studentBytes = await struktur.syncGet(
      new Request('http://localhost:3000/api/v1/integrations/profile-photo', {
        method: 'GET',
        headers: {
          authorization: `Bearer ${serviceToken(services, 'epoint-v2', 'profile:sync')}`,
          'x-profile-subject': 'sso:nisn:9000000001',
        },
      }),
    );
    expect(studentBytes.status).toBe(200);
    expect(studentBytes.headers.get('content-type')).toBe('image/webp');
  });

  it('otomatis memasukkan akun staf baru non-siswa ke lanyard struktur dan mengecualikan siswa baru', async () => {
    const services = createServices({ env: ENV });
    const struktur = createStrukturSekolahController(services);

    const adminLogin = await createAuthController(services).login(
      new Request('http://localhost:3000/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ identifier: '9000000000000002', password: DEMO_SSO_PASSWORD }),
      }),
    );
    const adminToken = (adminLogin.headers.get('set-cookie') ?? '').split(';')[0]?.split('=')[1];

    const newStaff = await services.manageRbac.createAccount({
      sessionToken: adminToken,
      identifier: '199912312026011009',
      identifierKind: 'NIP',
      displayName: 'Budi Santoso, S.Pd.',
      roles: ['GURU'],
      password: DEMO_SSO_PASSWORD,
    });

    const newStudent = await services.manageRbac.createAccount({
      sessionToken: adminToken,
      identifier: '9000099999',
      identifierKind: 'NISN',
      displayName: 'Siswa Baru Test',
      roles: ['SISWA'],
      password: DEMO_SSO_PASSWORD,
    });

    const listRes = await struktur.list();
    expect(listRes.status).toBe(200);
    const body = (await listRes.json()) as {
      data: { members: Array<{ id: string; name: string; role: string }> };
    };

    const staffMember = body.data.members.find((m) => m.id === newStaff.id);
    expect(staffMember).toBeDefined();
    expect(staffMember?.name).toBe('Budi Santoso, S.Pd.');
    expect(body.data.members.find((m) => m.id === newStudent.id)).toBeUndefined();
  });
});
