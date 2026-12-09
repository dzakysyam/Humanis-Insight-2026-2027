import { describe, expect, it } from 'vitest';
import { createServices } from '../../src/interface/http/composition-root';
import { createAuthController } from '../../src/interface/http/controllers/auth.controller';
import { createOidcController } from '../../src/interface/http/controllers/oidc.controller';
import { createPasswordController } from '../../src/interface/http/controllers/password.controller';
import { withErrorHandling } from '../../src/interface/http/responses/error-handler';
import { DEMO_SSO_PASSWORD } from '../../src/infrastructure/auth/in-memory-identity-repository';
import { ScryptPasswordHasher } from '../../src/infrastructure/auth/scrypt-password-hasher';
import { MemoryMailer } from '../../src/infrastructure/mail/smtp-mailer';
import { buatSandiSementara, periksaSandiBaru } from '../../src/domain/identity/password-policy';
import { randomBytes } from 'node:crypto';

/** Semua akun di berkas ini sintetis. */
const env = {
  nodeEnv: 'test' as const,
  appBaseUrl: 'http://localhost:3000',
  sessionSecret: 'test-secret-minimum-32-characters-long-ok',
  sessionTtlSeconds: 3600,
  devSessionHarnessEnabled: false,
  databaseUrl: null,
};
const B = 'http://localhost:3000';
const json = (url: string, body: unknown, cookie?: string) =>
  new Request(`${B}${url}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: B, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });

async function siapkan() {
  const mailer = new MemoryMailer(true);
  const services = createServices({ env, mailer });
  const hasher = new ScryptPasswordHasher();
  const siswa = await services.identityRepository.createAccount({
    identifier: '0099887766',
    identifierKind: 'NISN',
    username: null,
    displayName: 'Siswa Sintetis',
    email: 'siswa.sintetis@contoh.sch.id',
    phone: '',
    positionTitle: '',
    roles: ['SISWA'],
    ssoProvider: 'INTERNAL_NISN',
    ssoSubject: 'humanis:nisn:0099887766',
    studentId: '2627.10.001.9999',
    className: null,
    isActive: true,
    isDemo: false,
    passwordHash: hasher.hash('SandiAwal123'),
  });
  const auth = createAuthController(services);
  const pw = createPasswordController(services);
  const masuk = async (identifier: string, password: string) =>
    withErrorHandling((r: Request) => auth.login(r))(json('/api/v1/auth/login', { identifier, password }));
  return { services, mailer, siswa, auth, pw, masuk };
}
const cookieDari = (res: Response) => res.headers.get('set-cookie')!.split(';')[0]!;

describe('aturan kata sandi', () => {
  it('menolak pendek, tanpa angka, memuat identitas, atau terlalu umum', () => {
    expect(periksaSandiBaru('abc12')).not.toHaveLength(0);
    expect(periksaSandiBaru('hanyahuruf')).not.toHaveLength(0);
    expect(periksaSandiBaru('x0099887766y', { identifier: '0099887766' })).not.toHaveLength(0);
    expect(periksaSandiBaru('password1')).not.toHaveLength(0);
    expect(periksaSandiBaru('Kopi-Pagi-42')).toHaveLength(0);
  });
  it('sandi sementara 12 karakter dengan huruf dan angka, tanpa karakter membingungkan', () => {
    for (let i = 0; i < 50; i++) {
      const s = buatSandiSementara((n) => randomBytes(n));
      expect(s).toMatch(/^[a-km-zA-HJ-NP-Z2-9]{12}$/);
      expect(periksaSandiBaru(s)).toHaveLength(0);
    }
  });
});

describe('ubah kata sandi', () => {
  it('wajib sandi lama yang benar dan mematuhi aturan; setelah itu sandi baru dipakai masuk', async () => {
    const { pw, masuk } = await siapkan();
    const c = cookieDari(await masuk('0099887766', 'SandiAwal123'));
    const salah = await withErrorHandling((r: Request) => pw.change(r))(json('/api/v1/account/password', { current: 'keliru', next: 'Kopi-Pagi-42' }, c));
    expect(salah.status).toBe(400);
    const lemah = await withErrorHandling((r: Request) => pw.change(r))(json('/api/v1/account/password', { current: 'SandiAwal123', next: 'pendek' }, c));
    expect(lemah.status).toBe(400);
    const ok = await withErrorHandling((r: Request) => pw.change(r))(json('/api/v1/account/password', { current: 'SandiAwal123', next: 'Kopi-Pagi-42' }, c));
    expect(ok.status).toBe(200);
    expect((await masuk('0099887766', 'SandiAwal123')).status).toBe(401);
    expect((await masuk('0099887766', 'Kopi-Pagi-42')).status).toBe(200);
  });
  it('tanpa sesi ditolak 401', async () => {
    const { pw } = await siapkan();
    const r = await withErrorHandling((q: Request) => pw.change(q))(json('/api/v1/account/password', { current: 'a', next: 'Kopi-Pagi-42' }));
    expect(r.status).toBe(401);
  });
});

describe('lupa kata sandi', () => {
  it('pesan sama untuk akun ada/tidak ada; tautan sekali pakai; token tidak muncul di balasan', async () => {
    const { pw, mailer, masuk } = await siapkan();
    const ada = await withErrorHandling((r: Request) => pw.forgot(r))(json('/api/v1/auth/lupa-sandi', { identifier: '0099887766' }));
    const tidak = await withErrorHandling((r: Request) => pw.forgot(r))(json('/api/v1/auth/lupa-sandi', { identifier: 'tidak.ada' }));
    const a = (await ada.json()) as { data: { message: string } };
    const b = (await tidak.json()) as { data: { message: string } };
    expect(a.data.message).toBe(b.data.message);
    expect(JSON.stringify(a)).not.toMatch(/reset-sandi#t=/);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]!.to).toBe('siswa.sintetis@contoh.sch.id');
    const token = /reset-sandi#t=([A-Za-z0-9_-]+)/.exec(mailer.sent[0]!.text)![1]!;
    const lemah = await withErrorHandling((r: Request) => pw.reset(r))(json('/api/v1/auth/reset-sandi', { token, next: 'pendek' }));
    expect(lemah.status).toBe(400);
    const ok = await withErrorHandling((r: Request) => pw.reset(r))(json('/api/v1/auth/reset-sandi', { token, next: 'Teh-Sore-77' }));
    expect(ok.status).toBe(200);
    const ulang = await withErrorHandling((r: Request) => pw.reset(r))(json('/api/v1/auth/reset-sandi', { token, next: 'Teh-Sore-78' }));
    expect(ulang.status).toBe(400);
    expect((await masuk('0099887766', 'Teh-Sore-77')).status).toBe(200);
  });
  it('akun demo tidak dikirimi tautan', async () => {
    const { pw, mailer } = await siapkan();
    await withErrorHandling((r: Request) => pw.forgot(r))(json('/api/v1/auth/lupa-sandi', { identifier: '9000000000000002' }));
    expect(mailer.sent).toHaveLength(0);
  });
});

describe('reset oleh admin dan wajib ganti sandi', () => {
  it('admin memberi sandi sementara; login diarahkan ke ganti sandi dan OIDC ditahan sampai diganti', async () => {
    const { services, pw, masuk, siswa } = await siapkan();
    const admin = cookieDari(await masuk('9000000000000002', DEMO_SSO_PASSWORD));
    const r = await withErrorHandling((q: Request) => pw.adminReset(q, siswa.id))(json(`/api/v1/admin/accounts/${siswa.id}/password`, {}, admin));
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    const { data } = (await r.json()) as { data: { temporaryPassword: string } };
    const login = await masuk('0099887766', data.temporaryPassword);
    expect(login.status).toBe(200);
    const body = (await login.json()) as { data: { mustChangePassword: boolean; destination: string } };
    expect(body.data.mustChangePassword).toBe(true);
    expect(body.data.destination).toBe('/ganti-sandi?wajib=1');
    const c = cookieDari(login);
    const oidc = createOidcController(services);
    const auth = await oidc.authorize(new Request(`${B}/api/oidc/authorize?client_id=presta-app&response_type=code`, { headers: { cookie: c } }));
    expect(auth.status).toBe(302);
    expect(auth.headers.get('location')).toMatch(/\/ganti-sandi\?wajib=1&returnTo=%2Fapi%2Foidc%2Fauthorize/);
    const ganti = await withErrorHandling((q: Request) => pw.change(q))(json('/api/v1/account/password', { current: data.temporaryPassword, next: 'Kopi-Pagi-42' }, c));
    expect(ganti.status).toBe(200);
    const statusBody = (await (
      await withErrorHandling((q: Request) => pw.status(q))(new Request(`${B}/api/v1/account/password`, { headers: { cookie: c } }))
    ).json()) as { data: { mustChangePassword: boolean } };
    expect(statusBody.data.mustChangePassword).toBe(false);
  });
  it('bukan admin tidak bisa mereset akun lain', async () => {
    const { pw, masuk, siswa } = await siapkan();
    const guru = cookieDari(await masuk('9000000000000004', DEMO_SSO_PASSWORD).then(async (r) => (r.status === 200 ? r : masuk('9000000001', DEMO_SSO_PASSWORD))));
    const r = await withErrorHandling((q: Request) => pw.adminReset(q, siswa.id))(json(`/api/v1/admin/accounts/${siswa.id}/password`, {}, guru));
    expect(r.status).toBe(403);
  });
});
