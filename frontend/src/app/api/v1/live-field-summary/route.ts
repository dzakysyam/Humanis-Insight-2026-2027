import { NextResponse } from 'next/server';
import { z } from 'zod';
import { canAccessModule, isModuleKey } from '@humanis/backend';
import { resolveLauncherRegistry } from '@/lib/server/app-launcher';
import { getServices } from '@/lib/server/services';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export type LiveFieldKpi = {
  readonly label: string;
  readonly value: string;
  readonly sub: string;
};

export type LiveFieldSummaryPayload = {
  readonly status: 'available' | 'unavailable';
  readonly moduleKey: string;
  readonly sourceUrl: string;
  readonly fetchedAt: string;
  readonly kpis: readonly LiveFieldKpi[];
  readonly chartLabel: string;
  readonly chartUnit: string;
  readonly chartColor: string;
  readonly chartData: readonly { readonly label: string; readonly value: number }[];
  readonly message?: string;
};

const count = z.number().int().nonnegative();
const riasecSummary = z.object({
  data: z.object({
    periodLabel: z.string().trim().min(1),
    totalSiswa: count,
    sudahAsesmen: count,
    belumAsesmen: count,
    participationPct: z.number().min(0).max(100),
    classCount: count,
    typeCounts: z.object({ R: count, I: count, A: count, S: count, E: count, C: count }),
  }).refine((d) => d.totalSiswa === d.sudahAsesmen + d.belumAsesmen
    && Object.values(d.typeCounts).reduce((sum, n) => sum + n, 0) === d.sudahAsesmen),
});

const formatRp = (n: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

function originOf(url: string | null, fallback: string): string {
  if (!url) return fallback;
  try {
    return new URL(url).origin;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }

  const rawKey = new URL(request.url).searchParams.get('moduleKey')?.trim().toUpperCase() ?? '';
  if (!isModuleKey(rawKey) || !user.roles.some((r) => canAccessModule(r, rawKey))) {
    return NextResponse.json({ error: { message: 'Modul tidak diizinkan.' } }, { status: 403 });
  }

  const launcher = resolveLauncherRegistry();
  const audience = process.env.SERVICE_AUDIENCE?.trim() || 'smk-tiara-nusa-services';
  const fetchedAt = new Date().toISOString();

  let token = '';
  try {
    token = getServices().fieldIntegrationInbox.mintServiceToken('humanis-insight', audience, 'summary:read', 90);
  } catch {
    return NextResponse.json({
      data: {
        status: 'unavailable',
        moduleKey: rawKey,
        sourceUrl: '',
        fetchedAt,
        kpis: [],
        chartLabel: 'Ringkasan',
        chartUnit: '',
        chartColor: '#123568',
        chartData: [],
        message: 'Kunci layanan SSO belum dikonfigurasi.',
      } satisfies LiveFieldSummaryPayload,
    });
  }

  const headers = { authorization: `Bearer ${token}` };

  if (rawKey === 'TATA_USAHA') {
    const base = originOf(launcher.TATA_USAHA.targetUrl, 'https://sentra-tu-smktn.vercel.app');
    try {
      const res = await fetch(`${base}/api/integration/summary`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        data: {
          totalLetters: number;
          verifiedLetters: number;
          submittedLetters: number;
          totalReports: number;
          totalStudents: number;
          totalChargesCount: number;
          totalBilled: number;
          totalPaid: number;
          totalArrears: number;
          paidPercent: number;
          pendingPayments: number;
        };
      };
      const d = json.data;
      const payload: LiveFieldSummaryPayload = {
        status: 'available',
        moduleKey: rawKey,
        sourceUrl: base,
        fetchedAt,
        kpis: [
          { label: 'Total Terbayar', value: formatRp(d.totalPaid), sub: `${d.paidPercent}% dari ${formatRp(d.totalBilled)}` },
          { label: 'Total Tunggakan', value: formatRp(d.totalArrears), sub: `${d.pendingPayments} pembayaran menunggu cek` },
          { label: 'Siswa Terdata', value: String(d.totalStudents), sub: `${d.totalChargesCount} tagihan SPP/SPMB/Tahunan` },
          { label: 'Surat & Laporan TU', value: `${d.verifiedLetters}/${d.totalLetters}`, sub: `${d.submittedLetters} menunggu · ${d.totalReports} laporan` },
        ],
        chartLabel: 'Ringkasan Operasional & Keuangan SENTRA',
        chartUnit: 'item',
        chartColor: '#123568',
        chartData: [
          { label: 'Siswa', value: d.totalStudents },
          { label: 'Tagihan', value: d.totalChargesCount },
          { label: 'Persentase %', value: Math.round(d.paidPercent) },
          { label: 'Surat Total', value: d.totalLetters },
          { label: 'Terverifikasi', value: d.verifiedLetters },
          { label: 'Laporan TU', value: d.totalReports },
        ],
      };
      return NextResponse.json({ data: payload }, { headers: { 'cache-control': 'no-store' } });
    } catch {
      return NextResponse.json({
        data: {
          status: 'unavailable',
          moduleKey: rawKey,
          sourceUrl: base,
          fetchedAt,
          kpis: [],
          chartLabel: 'Ringkasan SENTRA',
          chartUnit: '',
          chartColor: '#123568',
          chartData: [],
          message: 'Layanan SENTRA TU sedang tidak terjangkau.',
        } satisfies LiveFieldSummaryPayload,
      });
    }
  }

  if (rawKey === 'EPOINT') {
    const base = originOf(launcher.EPOINT.targetUrl, 'https://epoint-smktn.vercel.app');
    try {
      const res = await fetch(`${base}/api/v1/integrations/summary`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        data: {
          kpi: {
            totalSiswaAktif: number;
            totalPelanggaran: number;
            totalPoinPelanggaran: number;
            totalPrestasi: number;
            totalPerluPembinaan: number;
          };
          breakdown: {
            ringan: number;
            sedang: number;
            berat: number;
            mplbKasus: number;
            tjktKasus: number;
          };
        };
      };
      const { kpi, breakdown } = json.data;
      const payload: LiveFieldSummaryPayload = {
        status: 'available',
        moduleKey: rawKey,
        sourceUrl: base,
        fetchedAt,
        kpis: [
          { label: 'Siswa Aktif Terpantau', value: String(kpi.totalSiswaAktif), sub: 'Skor awal baku 100 poin' },
          { label: 'Catatan Pelanggaran', value: String(kpi.totalPelanggaran), sub: `Akumulasi -${kpi.totalPoinPelanggaran} poin` },
          { label: 'Catatan Prestasi', value: String(kpi.totalPrestasi), sub: 'Penghargaan & poin positif' },
          { label: 'Perlu Pembinaan', value: String(kpi.totalPerluPembinaan), sub: `MPLB ${breakdown.mplbKasus} · TJKT ${breakdown.tjktKasus}` },
        ],
        chartLabel: 'Analisis Poin & Kedisiplinan E-Point',
        chartUnit: 'catatan',
        chartColor: '#173b63',
        chartData: [
          { label: 'Siswa Aktif', value: kpi.totalSiswaAktif },
          { label: 'Prestasi', value: kpi.totalPrestasi },
          { label: 'Ringan', value: breakdown.ringan },
          { label: 'Sedang', value: breakdown.sedang },
          { label: 'Berat', value: breakdown.berat },
          { label: 'MPLB', value: breakdown.mplbKasus },
          { label: 'TJKT', value: breakdown.tjktKasus },
          { label: 'Pembinaan', value: kpi.totalPerluPembinaan },
        ],
      };
      return NextResponse.json({ data: payload }, { headers: { 'cache-control': 'no-store' } });
    } catch {
      return NextResponse.json({
        data: {
          status: 'unavailable',
          moduleKey: rawKey,
          sourceUrl: base,
          fetchedAt,
          kpis: [],
          chartLabel: 'Ringkasan E-Point',
          chartUnit: '',
          chartColor: '#173b63',
          chartData: [],
          message: 'Layanan E-Point sedang tidak terjangkau.',
        } satisfies LiveFieldSummaryPayload,
      });
    }
  }

  if (rawKey === 'PRESTA') {
    const base = originOf(launcher.PRESTA.targetUrl, 'https://presta-smktn.vercel.app');
    try {
      const res = await fetch(`${base}/api/v1/integrasi/ringkasan`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8500),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        data: {
          tanggal: string;
          tingkat: number | null;
          jumlahKelas: number;
          total: {
            total: number;
            hadir: number;
            terlambat: number;
            izin: number;
            sakit: number;
            tanpaKeterangan: number;
            belum: number;
          };
          tren: Array<{ tanggal: string; hadir: number }>;
        };
      };
      const d = json.data;
      const t = d.total;
      const payload: LiveFieldSummaryPayload = {
        status: 'available',
        moduleKey: rawKey,
        sourceUrl: base,
        fetchedAt,
        kpis: [
          { label: 'Tingkat Kehadiran', value: d.tingkat === null ? '0%' : `${Math.round(d.tingkat)}%`, sub: `Tanggal ${d.tanggal}` },
          { label: 'Hadir & Terlambat', value: String(t.hadir), sub: `${t.terlambat} terlambat · ${d.jumlahKelas} kelas` },
          { label: 'Izin & Sakit', value: String(t.izin + t.sakit), sub: `Izin ${t.izin} · Sakit ${t.sakit}` },
          { label: 'Tanpa Ket. / Belum', value: `${t.tanpaKeterangan}/${t.belum}`, sub: `Dari ${t.total} siswa terjadwal` },
        ],
        chartLabel: 'Tren Kehadiran Harian PRESTA',
        chartUnit: 'siswa hadir',
        chartColor: '#1d4ed8',
        chartData:
          d.tren.length > 0
            ? d.tren.map((pt) => {
                const [, m, day] = pt.tanggal.split('-');
                return { label: `${Number(day)}/${Number(m)}`, value: pt.hadir };
              })
            : [
                { label: 'Hadir', value: t.hadir },
                { label: 'Terlambat', value: t.terlambat },
                { label: 'Izin', value: t.izin },
                { label: 'Sakit', value: t.sakit },
                { label: 'TK', value: t.tanpaKeterangan },
              ],
      };
      return NextResponse.json({ data: payload }, { headers: { 'cache-control': 'no-store' } });
    } catch {
      return NextResponse.json({
        data: {
          status: 'unavailable',
          moduleKey: rawKey,
          sourceUrl: base,
          fetchedAt,
          kpis: [],
          chartLabel: 'Tren Kehadiran PRESTA',
          chartUnit: '',
          chartColor: '#1d4ed8',
          chartData: [],
          message: 'Layanan PRESTA sedang tidak terjangkau.',
        } satisfies LiveFieldSummaryPayload,
      });
    }
  }

  if (rawKey === 'RIASEC') {
    const base = originOf(launcher.RIASEC.targetUrl, 'https://riasec-smktn.vercel.app');
    let message = 'Koneksi ke RIASEC gagal. Coba muat ulang.';
    try {
      const res = await fetch(`${base}/api/v1/integrations/summary`, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const code = json && typeof json === 'object' && 'code' in json ? json.code : null;
        if (res.status === 401 || res.status === 403 || code === 'OIDC_CONFIG' || code === 'JWKS_UNAVAILABLE') {
          message = 'Autentikasi layanan RIASEC gagal. Minta admin memeriksa konfigurasi SSO kedua aplikasi.';
        } else if (code === 'DATA_UNAVAILABLE') {
          message = 'RIASEC tidak dapat membaca data siswa. Minta admin memeriksa koneksi dan izin basis data.';
        } else {
          message = `Ringkasan RIASEC belum tersedia (HTTP ${res.status}). Coba muat ulang.`;
        }
        throw new Error('RIASEC upstream');
      }
      message = 'Format atau jumlah data dari RIASEC tidak sesuai. Ringkasan belum dapat ditampilkan.';
      const { data: d } = riasecSummary.parse(json);
      const payload: LiveFieldSummaryPayload = {
        status: 'available',
        moduleKey: rawKey,
        sourceUrl: base,
        fetchedAt,
        kpis: [
          { label: 'Total Siswa', value: String(d.totalSiswa), sub: `${d.classCount} kelas · Periode ${d.periodLabel}` },
          { label: 'Sudah Asesmen', value: String(d.sudahAsesmen), sub: `${d.participationPct}% partisipasi` },
          { label: 'Belum Asesmen', value: String(d.belumAsesmen), sub: 'Perlu tindak lanjut BK' },
          {
            label: 'Tipe Terbanyak',
            value: d.sudahAsesmen === 0 ? '—' :
              (['R', 'I', 'A', 'S', 'E', 'C'] as ('R' | 'I' | 'A' | 'S' | 'E' | 'C')[]).sort(
                (a, b) => (d.typeCounts[b] ?? 0) - (d.typeCounts[a] ?? 0),
              )[0] ?? '-',
            sub: 'Berdasarkan skor Holland dominan',
          },
        ],
        chartLabel: 'Sebaran Tipe Minat Bakat Holland (R-I-A-S-E-C)',
        chartUnit: 'siswa',
        chartColor: '#0b5146',
        chartData: [
          { label: 'R · Realistic', value: d.typeCounts.R ?? 0 },
          { label: 'I · Investigative', value: d.typeCounts.I ?? 0 },
          { label: 'A · Artistic', value: d.typeCounts.A ?? 0 },
          { label: 'S · Social', value: d.typeCounts.S ?? 0 },
          { label: 'E · Enterprising', value: d.typeCounts.E ?? 0 },
          { label: 'C · Conventional', value: d.typeCounts.C ?? 0 },
        ],
      };
      return NextResponse.json({ data: payload }, { headers: { 'cache-control': 'no-store' } });
    } catch (error) {
      if (error instanceof Error && error.name === 'TimeoutError') {
        message = 'RIASEC belum merespons dalam 15 detik. Coba muat ulang.';
      }
      return NextResponse.json({
        data: {
          status: 'unavailable',
          moduleKey: rawKey,
          sourceUrl: base,
          fetchedAt,
          kpis: [],
          chartLabel: 'Sebaran Tipe Minat Bakat Holland (R-I-A-S-E-C)',
          chartUnit: 'siswa',
          chartColor: '#0b5146',
          chartData: [],
          message,
        } satisfies LiveFieldSummaryPayload,
      });
    }
  }

  return NextResponse.json({ error: { message: 'Ringkasan live tidak tersedia untuk modul ini.' } }, { status: 404 });
}
