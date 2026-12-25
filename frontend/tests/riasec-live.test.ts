// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { GET } from '../src/app/api/v1/live-field-summary/route';

vi.mock('@/lib/server/session', () => ({ getCurrentUser: async () => ({ roles: ['KEPALA_SEKOLAH'] }) }));
vi.mock('@/lib/server/app-launcher', () => ({
  resolveLauncherRegistry: () => ({ RIASEC: { targetUrl: 'https://riasec.test/api/auth/login' } }),
}));
vi.mock('@/lib/server/services', () => ({
  getServices: () => ({ fieldIntegrationInbox: { mintServiceToken: () => 'test' } }),
}));

afterEach(() => vi.unstubAllGlobals());

const data = {
  totalSiswa: 424, sudahAsesmen: 0, belumAsesmen: 424, participationPct: 0, classCount: 12,
  periodLabel: '2026/2027', typeCounts: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
};

async function summary(response: Response | Error) {
  vi.stubGlobal('fetch', vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  }));
  const result = await GET(new Request('https://humanis.test/api/v1/live-field-summary?moduleKey=RIASEC'));
  return (await result.json()).data;
}

it('menampilkan populasi yang valid, tanpa predikat semu ketika belum ada asesmen', async () => {
  const result = await summary(Response.json({ data }));
  expect(result.status).toBe('available');
  expect(result.kpis[0].value).toBe('424');
  expect(result.kpis[3].value).toBe('—');
});
it('membaca tipe dominan jika ada hasil asesmen', async () => {
  const result = await summary(Response.json({ data: { ...data, sudahAsesmen: 1, belumAsesmen: 423,
    participationPct: 0.2, typeCounts: { ...data.typeCounts, S: 1 } } }));
  expect(result.kpis[3].value).toBe('S');
});
it.each([
  [401, '', 'Autentikasi'], [403, '', 'Autentikasi'], [503, 'JWKS_UNAVAILABLE', 'Autentikasi'],
  [503, 'DATA_UNAVAILABLE', 'basis data'], [500, '', 'HTTP 500'],
] as const)('membedakan status %s dan kode %s', async (status, code, label) => {
  const result = await summary(Response.json({ code }, { status }));
  expect(result.status).toBe('unavailable');
  expect(result.message).toContain(label);
  expect(result.kpis).toEqual([]);
});
it('menolak jumlah yang tidak konsisten', async () => {
  const result = await summary(Response.json({ data: { ...data, totalSiswa: 0 } }));
  expect(result.message).toContain('tidak sesuai');
});
it('memberi keterangan khusus untuk batas waktu koneksi', async () => {
  const timeout = new Error();
  timeout.name = 'TimeoutError';
  expect((await summary(timeout)).message).toContain('15 detik');
});
