import { describe, expect, it } from 'vitest';
import { DEMO_SSO_PASSWORD, createAuthController, createProfilePhotoController, createServices, type AppEnv } from '../../src/server';

const ENV: AppEnv = {
  nodeEnv: 'test',
  appBaseUrl: 'http://localhost:3000',
  sessionSecret: 'test-secret-for-profile-photo-suite-needs-sixty-four-characters-ok',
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

describe('Foto profil akun Humanis', () => {
  it('hanya pengguna yang masuk; origin asing ditolak; foto palsu ditolak; simpan, baca, hapus', async () => {
    const services = createServices({ env: ENV });
    const photos = createProfilePhotoController(services);
    const login = await createAuthController(services).login(
      new Request('http://localhost:3000/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
        body: JSON.stringify({ identifier: '9000000000000005', password: DEMO_SSO_PASSWORD }),
      }),
    );
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const req = (method: string, body?: Uint8Array, origin = 'http://localhost:3000', withCookie = true) =>
      new Request('http://localhost:3000/api/v1/profil/foto', {
        method,
        headers: { ...(withCookie ? { cookie } : {}), origin },
        body: body as RequestInit['body'],
      });

    expect((await photos.status(new Request('http://localhost:3000/api/v1/profil'))).status).toBe(401);
    expect((await photos.put(req('PUT', WEBP, 'https://asing.test'))).status).toBe(403);
    expect((await photos.put(req('PUT', new TextEncoder().encode('<svg/>')))).status).toBe(415);
    expect((await photos.put(req('PUT', WEBP))).status).toBe(200);
    const status = (await (await photos.status(new Request('http://localhost:3000/api/v1/profil', { headers: { cookie } }))).json()) as { sso: boolean; photoVersion: number };
    expect(status.sso).toBe(true);
    expect(typeof status.photoVersion).toBe('number');
    const photo = await photos.get(req('GET'));
    expect(photo.headers.get('content-type')).toBe('image/webp');
    expect(photo.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await photos.remove(req('DELETE'))).status).toBe(200);
    expect((await photos.get(req('GET'))).status).toBe(404);
    expect((await photos.get(req('GET', undefined, 'http://localhost:3000', false))).status).toBe(401);
  });
});
