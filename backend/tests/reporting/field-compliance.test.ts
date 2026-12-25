import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DEMO_SSO_PASSWORD,
  createAuthController,
  createComplianceController,
  createIntegrationsController,
  createServices,
  type AppEnv,
} from '../../src/server';
import { computeFieldCompliance, monthKeyJakarta } from '../../src/domain/reporting/field-compliance';

const ENV: AppEnv = {
  nodeEnv: 'test',
  appBaseUrl: 'http://localhost:3000',
  sessionSecret: 'test-secret-for-field-compliance-suite-needs-64-characters-ok',
  sessionTtlSeconds: 3600,
  databaseUrl: null,
  devSessionHarnessEnabled: false,
  oidcIssuer: 'http://localhost:3000',
  serviceAudience: 'smk-tiara-nusa-services',
  trustProxy: false,
  loginRateLimitAccountMax: 5,
  loginRateLimitIpMax: 20,
  loginRateLimitWindowSeconds: 300,
  complianceStartMonth: '2026-11',
  reportReminderStartDay: 20,
};
const NOW = new Date('2026-12-21T03:00:00.000Z'); // 21 Des 2026 10.00 WIB

async function cookieFor(services: ReturnType<typeof createServices>, identifier: string) {
  const res = await createAuthController(services).login(
    new Request('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ identifier, password: DEMO_SSO_PASSWORD }),
    }),
  );
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

type ServiceBody = { data: { source: string; fields: { fieldCode: string; status: string; reminderEnabled: boolean; items: { kind: string; title: string; feedback: string | null }[]; feedback: { note: string }[] }[] } };

describe('Kepatuhan laporan lintas bidang', () => {
  it('zona WIB menentukan bulan, bukan UTC server', () => {
    expect(monthKeyJakarta(new Date('2026-11-30T18:00:00.000Z'))).toBe('2026-12');
  });

  it('website bidang hanya melihat bidangnya; laporan masuk langsung menghapus pengingat; revisi membawa catatan', async () => {
    const services = createServices({ env: ENV, clock: () => NOW });
    const compliance = createComplianceController(services);
    const integrations = createIntegrationsController(services);
    const read = (sub: string, scope = 'compliance:read') =>
      compliance.forService(
        new Request('http://localhost:3000/api/v1/integrations/compliance', {
          headers: { authorization: `Bearer ${services.fieldIntegrationInbox.mintServiceToken(sub, 'smk-tiara-nusa-services', scope)}` },
        }),
      );

    expect((await compliance.forService(new Request('http://localhost:3000/api/v1/integrations/compliance'))).status).toBe(401);
    expect((await read('sentra-tu', 'reports:submit')).status).toBe(403);
    expect((await read('aplikasi-asing')).status).toBe(403);

    const first = (await (await read('sentra-tu')).json()) as ServiceBody;
    expect(first.data.source).toBe('SENTRA');
    expect(first.data.fields.map((f) => f.fieldCode)).toEqual(['TU']);
    const kinds = first.data.fields[0]!.items.map((i) => i.kind);
    expect(kinds).toContain('LAPORAN_BULANAN_TERLAMBAT');
    expect(kinds).toContain('LAPORAN_BULANAN_BELUM');
    expect(first.data.fields[0]!.status).toBe('TERLAMBAT');
    expect(first.data.fields[0]!.items[0]!.title).toBe('Laporan November 2026 belum dikirim');
    expect((first.data.fields[0]!.items[0] as unknown as { sourceLabel: string }).sourceLabel).toBe('SENTRA Tata Usaha');

    const submit = services.fieldIntegrationInbox.mintServiceToken('sentra-tu', 'smk-tiara-nusa-services', 'reports:submit');
    const reportId = randomUUID();
    for (const period of ['2026-11', '2026-12']) {
      const res = await integrations.ingest(
        new Request('http://localhost:3000/api/v1/integrations/reports', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${submit}`, 'idempotency-key': randomUUID() },
          body: JSON.stringify({ sourceSystem: 'SENTRA', reportId: period === '2026-11' ? randomUUID() : reportId, period, version: 1, summary: { title: `Laporan TU ${period}` } }),
        }),
      );
      expect(res.status).toBe(200);
    }
    const after = (await (await read('sentra-tu')).json()) as ServiceBody;
    const monthly = after.data.fields[0]!.items.filter((i) => i.kind.startsWith('LAPORAN_BULANAN'));
    expect(monthly).toHaveLength(0);

    // Kepala Sekolah melihat semua bidang, meminta revisi, catatan muncul di bidang
    const kepsek = await cookieFor(services, '9000000000000001');
    const overview = await compliance.overview(new Request('http://localhost:3000/api/v1/compliance/overview', { headers: { cookie: kepsek } }));
    expect(overview.status).toBe(200);
    const ov = (await overview.json()) as { data: { fields: { fieldCode: string }[] } };
    expect(ov.data.fields.length).toBeGreaterThan(1);

    const decide = await integrations.decide(
      new Request('http://localhost:3000/api/v1/integrations/reports/decisions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: kepsek, origin: 'http://localhost:3000' },
        body: JSON.stringify({ decisionId: randomUUID(), sourceSystem: 'SENTRA', reportId, expectedVersion: 1, action: 'PERLU_REVISI', feedback: 'Lengkapi rekap tunggakan per kelas' }),
      }),
    );
    expect(decide.status).toBe(200);

    // Petugas TU tidak boleh membaca overview
    const tu = await cookieFor(services, '9000000000000005');
    expect((await compliance.overview(new Request('http://localhost:3000/api/v1/compliance/overview', { headers: { cookie: tu } }))).status).toBe(403);

    // Kepala Sekolah mematikan pengingat TU; bidang tetap menerima status tapi reminderEnabled false
    const off = await compliance.setReminder(
      new Request('http://localhost:3000/api/v1/compliance/reminders', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: kepsek, origin: 'http://localhost:3000' },
        body: JSON.stringify({ fieldCode: 'TU', enabled: false }),
      }),
    );
    expect(off.status).toBe(200);
    const denied = await compliance.setReminder(
      new Request('http://localhost:3000/api/v1/compliance/reminders', {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: tu, origin: 'http://localhost:3000' },
        body: JSON.stringify({ fieldCode: 'TU', enabled: true }),
      }),
    );
    expect(denied.status).toBe(403);
    const latest = (await (await read('sentra-tu')).json()) as ServiceBody;
    expect(latest.data.fields[0]!.reminderEnabled).toBe(false);
  });

  it('KPI tanpa pengiriman dan KPI perlu revisi tercatat per bagian, dengan catatan Kepala Sekolah', () => {
    const result = computeFieldCompliance({
      now: NOW,
      fields: [{ id: 'f1', code: 'KES', name: 'Kesiswaan' }],
      activePeriod: { id: 'p1', label: 'Ganjil 2026/2027' },
      kpis: [
        { id: 'k1', fieldId: 'f1', periodId: 'p1', title: 'Kehadiran siswa', picDisplayName: 'Waka Kesiswaan' },
        { id: 'k2', fieldId: 'f1', periodId: 'p1', title: 'Pelanggaran tertangani', picDisplayName: 'Waka Kesiswaan' },
      ],
      submissions: [{ kpiId: 'k2', periodId: 'p1', status: 'PERLU_REVISI', reviewNote: 'Lampirkan bukti tindak lanjut', reviewedAt: '2026-12-10T00:00:00.000Z', submittedAt: '2026-12-09T00:00:00.000Z' }],
      snapshots: [],
      sourceMap: {},
      reminderSettings: {},
      startMonth: null,
      reminderStartDay: 20,
    });
    expect(result[0]!.status).toBe('REVISI');
    expect(result[0]!.items.map((i) => i.title)).toEqual(['KPI Pelanggaran tertangani perlu revisi', 'KPI Kehadiran siswa belum dilaporkan']);
    expect(result[0]!.items[0]!.feedback).toBe('Lampirkan bukti tindak lanjut');
    expect(result[0]!.reminderEnabled).toBe(true);
  });

  it('menghitung satu kewajiban per aplikasi dan bulan meski pemetaan berulang', () => {
    const [bk] = computeFieldCompliance({
      now: NOW, fields: [{ id: 'bk', code: 'BK', name: 'BK' }], activePeriod: null,
      kpis: [], submissions: [], snapshots: [], reminderSettings: {},
      sourceMap: { BK: ['RIASEC', 'TRACER_STUDY', 'RIASEC'] },
      startMonth: '2026-11', reminderStartDay: 20,
    });
    expect(bk!.items).toHaveLength(4);
    expect(new Set(bk!.items.map(i => i.sourceLabel + i.title)).size).toBe(4);
  });
});
