import { NextResponse } from 'next/server';
import PptxGenJS from 'pptxgenjs';
import {
  MODULE_LABELS,
  ROLE_LABELS,
  SSO_PROVIDER_LABELS,
  listAccessibleModules,
  type SsoProviderKind,
} from '@humanis/backend';
import { getServices } from '@/lib/server/services';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const NAVY = '123568';
const INK = '18181B';
const MUTED = '52525B';
const CREAM = 'F8F5EE';
const WHITE = 'FFFFFF';
const BORDER = 'E4E4E7';
const ACCENT_GREEN = '059669';
const ACCENT_AMBER = 'D97706';

function formatRingkasPayload(summary: Record<string, unknown>): string {
  const entries = Object.entries(summary);
  if (entries.length === 0) return 'Tidak ada ringkasan tambahan';
  return entries
    .slice(0, 4)
    .map(([k, v]) => {
      const label = k.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
      const val = typeof v === 'number' ? v.toLocaleString('id-ID') : String(v ?? '-');
      return `${label}: ${val}`;
    })
    .join('  |  ');
}

/**
 * GET /api/v1/humanis/export-pptx
 * Ekspor presentasi PowerPoint (.pptx) langsung dari Dashboard Humanis Insight untuk SEMUA role.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }

  const token = await getSessionToken();
  const url = new URL(request.url);
  const periodId = url.searchParams.get('periodId') || undefined;
  const services = getServices();

  const tanggalCetak = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
  const roleLabel = user.roles.map((r) => ROLE_LABELS[r]).join(', ');

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Humanis Insight - SMK Tiara Nusa One';
  pptx.company = 'SMK Tiara Nusa One';

  // Khusus role SISWA: presentasi ringkasan pribadi siswa (tanpa data internal sekolah)
  if (user.roles.includes('SISWA')) {
    const account = await services.identityRepository.findById(user.id);
    const nisnMasked = account ? `${account.identifier.slice(0, 4)}******` : 'Belum tersedia';
    const ssoLabel =
      user.ssoProvider && user.ssoProvider in SSO_PROVIDER_LABELS
        ? SSO_PROVIDER_LABELS[user.ssoProvider as SsoProviderKind]
        : 'SSO Internal Siswa';

    pptx.title = `Ringkasan Beranda Siswa - ${user.displayName}`;

    const s1 = pptx.addSlide();
    s1.background = { color: NAVY };
    s1.addText('SMK TIARA NUSA ONE · HUMANIS INSIGHT', {
      x: 0.8,
      y: 1.3,
      w: 11.5,
      h: 0.45,
      fontSize: 13,
      bold: true,
      color: '93C5FD',
      fontFace: 'Calibri',
      charSpacing: 3,
    });
    s1.addText('Ringkasan Beranda Pribadi Siswa', {
      x: 0.8,
      y: 1.9,
      w: 11.5,
      h: 1.1,
      fontSize: 36,
      bold: true,
      color: WHITE,
      fontFace: 'Calibri',
    });
    s1.addText(`${user.displayName} · Kelas ${account?.className ?? 'Belum tersedia'}`, {
      x: 0.8,
      y: 3.15,
      w: 10.5,
      h: 0.5,
      fontSize: 18,
      color: CREAM,
      fontFace: 'Calibri',
    });
    s1.addText(`Role: ${roleLabel}\nTanggal cetak: ${tanggalCetak}`, {
      x: 0.8,
      y: 4.35,
      w: 9,
      h: 0.9,
      fontSize: 13,
      color: 'E2E8F0',
      fontFace: 'Calibri',
    });

    const s2 = pptx.addSlide();
    s2.background = { color: CREAM };
    s2.addText('Identitas Akun & Layanan SSO Siswa', {
      x: 0.7,
      y: 0.5,
      w: 11.8,
      h: 0.6,
      fontSize: 24,
      bold: true,
      color: NAVY,
      fontFace: 'Calibri',
    });
    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Informasi', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Nilai', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      ],
      [{ text: 'Nama Lengkap', options: { bold: true, color: INK } }, { text: user.displayName, options: { color: INK } }],
      [{ text: 'NISN (Disamarkan)', options: { bold: true, color: INK } }, { text: nisnMasked, options: { color: INK } }],
      [{ text: 'Kelas', options: { bold: true, color: INK } }, { text: account?.className ?? 'Belum tersedia', options: { color: INK } }],
      [{ text: 'Metode SSO', options: { bold: true, color: INK } }, { text: ssoLabel, options: { color: INK } }],
      [{ text: 'Layanan Terhubung', options: { bold: true, color: INK } }, { text: 'Presta (Presensi & Kehadiran) · Tracer Study (Biodata Alumni)', options: { color: NAVY } }],
    ];
    s2.addTable(rows, {
      x: 0.7,
      y: 1.4,
      w: 11.9,
      fontSize: 12,
      fontFace: 'Calibri',
      border: { type: 'solid', color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      rowH: 0.55,
      colW: [3.6, 8.3],
    });

    const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'content-disposition': 'attachment; filename="beranda-siswa-humanis.pptx"',
        'cache-control': 'no-store',
      },
    });
  }

  const accessible = listAccessibleModules(user.roles);
  const canViewInbox = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN_IT');

  const [overview, snapshots] = await Promise.all([
    accessible.includes('HUMANIS')
      ? services.humanisService.getOverview(token, periodId).catch(() => null)
      : Promise.resolve(null),
    canViewInbox ? services.fieldIntegrationInbox.listSnapshots(token).catch(() => []) : Promise.resolve([]),
  ]);

  const periodLabel = overview?.activePeriod.label ?? 'Periode Aktif';
  pptx.subject = `Laporan Dashboard Humanis Insight - ${periodLabel}`;
  pptx.title = `Dashboard Humanis Insight - ${periodLabel}`;

  // Slide 1: Sampul
  const slide1 = pptx.addSlide();
  slide1.background = { color: NAVY };
  slide1.addText('SMK TIARA NUSA ONE', {
    x: 0.8,
    y: 1.3,
    w: 11.5,
    h: 0.45,
    fontSize: 13,
    bold: true,
    color: '93C5FD',
    fontFace: 'Calibri',
    charSpacing: 3,
  });
  slide1.addText('Laporan Dashboard Humanis Insight', {
    x: 0.8,
    y: 1.9,
    w: 11.5,
    h: 1.1,
    fontSize: 36,
    bold: true,
    color: WHITE,
    fontFace: 'Calibri',
  });
  slide1.addText(`Periode: ${periodLabel}  |  Role: ${roleLabel}`, {
    x: 0.8,
    y: 3.15,
    w: 11.2,
    h: 0.5,
    fontSize: 18,
    color: CREAM,
    fontFace: 'Calibri',
  });
  slide1.addShape(pptx.ShapeType.line, {
    x: 0.8,
    y: 4.15,
    w: 3.2,
    h: 0,
    line: { color: '60A5FA', width: 2 },
  });
  slide1.addText(`Disiapkan untuk: ${user.displayName}\nTanggal cetak: ${tanggalCetak}`, {
    x: 0.8,
    y: 4.45,
    w: 9,
    h: 0.9,
    fontSize: 13,
    color: 'E2E8F0',
    fontFace: 'Calibri',
  });

  // Slide 2: Ringkasan KPI (atau Modul Terakses jika non-Humanis)
  const slide2 = pptx.addSlide();
  slide2.background = { color: CREAM };
  slide2.addText(overview ? 'Ringkasan Capaian Kinerja Sekolah' : 'Ringkasan Modul Sekolah Terakses', {
    x: 0.7,
    y: 0.5,
    w: 11.8,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide2.addText(
    overview
      ? `Periode aktif: ${periodLabel} · Cakupan: ${overview.scope === 'SCHOOL_WIDE' ? 'Seluruh Bidang' : 'Indikator Saya'}`
      : `Akses role: ${roleLabel}`,
    {
      x: 0.7,
      y: 1.05,
      w: 11.8,
      h: 0.35,
      fontSize: 12,
      color: MUTED,
      fontFace: 'Calibri',
    },
  );

  if (overview) {
    const kpiCards = [
      { label: 'Total Indikator KPI', value: String(overview.summary.totalKpis), accent: NAVY },
      { label: 'Disetujui', value: String(overview.summary.approvedCount), accent: ACCENT_GREEN },
      { label: 'Menunggu Validasi', value: String(overview.summary.pendingCount), accent: ACCENT_AMBER },
      {
        label: 'Rata-rata Capaian',
        value:
          overview.summary.averageProgressPercent !== null
            ? `${overview.summary.averageProgressPercent}%`
            : 'Belum ada data',
        accent: NAVY,
      },
    ];

    kpiCards.forEach((card, idx) => {
      const x = 0.7 + idx * 3.05;
      slide2.addShape(pptx.ShapeType.roundRect, {
        x,
        y: 1.75,
        w: 2.8,
        h: 1.75,
        fill: { color: WHITE },
        line: { color: BORDER, width: 1 },
        rectRadius: 0.08,
      });
      slide2.addText(card.label, {
        x: x + 0.2,
        y: 1.95,
        w: 2.4,
        h: 0.4,
        fontSize: 12,
        bold: true,
        color: MUTED,
        fontFace: 'Calibri',
      });
      slide2.addText(card.value, {
        x: x + 0.2,
        y: 2.45,
        w: 2.4,
        h: 0.75,
        fontSize: 28,
        bold: true,
        color: card.accent,
        fontFace: 'Calibri',
      });
    });

    const fieldRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Bidang', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Kode', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Total KPI', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
        { text: 'Disetujui', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
        { text: 'Rata-rata Capaian', options: { bold: true, fill: { color: NAVY }, color: WHITE, align: 'right' } },
      ],
    ];

    for (const recap of overview.fieldRecaps.slice(0, 8)) {
      const avg = recap.averageProgressPercent !== null ? `${recap.averageProgressPercent}%` : '-';
      fieldRows.push([
        { text: recap.fieldName, options: { color: INK } },
        { text: recap.fieldCode, options: { color: MUTED } },
        { text: String(recap.totalKpis), options: { align: 'right', color: INK } },
        { text: String(recap.approvedCount), options: { align: 'right', color: ACCENT_GREEN } },
        { text: avg, options: { align: 'right', bold: true, color: NAVY } },
      ]);
    }

    slide2.addTable(fieldRows, {
      x: 0.7,
      y: 3.85,
      w: 11.9,
      fontSize: 11,
      fontFace: 'Calibri',
      border: { type: 'solid', color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      rowH: 0.36,
      colW: [4.5, 1.4, 1.8, 1.8, 2.4],
    });
  } else {
    const modRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Modul Sekolah', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Status Integrasi', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      ],
      ...accessible.map((m) => [
        { text: MODULE_LABELS[m], options: { color: INK, bold: true } },
        { text: 'Terhubung SSO OIDC', options: { color: ACCENT_GREEN } },
      ]),
    ];
    slide2.addTable(modRows, {
      x: 0.7,
      y: 1.65,
      w: 11.9,
      fontSize: 12,
      fontFace: 'Calibri',
      border: { type: 'solid', color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      rowH: 0.5,
      colW: [7.5, 4.4],
    });
  }

  // Slide 3: Laporan Lintas Aplikasi Bidang (untuk Kepsek/Admin) atau Modul Terakses (untuk staff lain)
  const slide3 = pptx.addSlide();
  slide3.background = { color: CREAM };
  slide3.addText(canViewInbox ? 'Laporan Masuk Aplikasi Bidang' : 'Modul Terhubung & Akses SSO', {
    x: 0.7,
    y: 0.5,
    w: 11.8,
    h: 0.6,
    fontSize: 24,
    bold: true,
    color: NAVY,
    fontFace: 'Calibri',
  });
  slide3.addText(
    canViewInbox
      ? 'Ringkasan laporan terbaru yang dikirim oleh SENTRA TU, Tracer Study, PRESTA, dan E-Point'
      : `Daftar modul sekolah yang dapat diakses oleh ${user.displayName} (${roleLabel})`,
    {
      x: 0.7,
      y: 1.05,
      w: 11.8,
      h: 0.35,
      fontSize: 12,
      color: MUTED,
      fontFace: 'Calibri',
    },
  );

  if (canViewInbox) {
    if (snapshots.length === 0) {
      slide3.addShape(pptx.ShapeType.roundRect, {
        x: 0.7,
        y: 1.8,
        w: 11.9,
        h: 1.4,
        fill: { color: WHITE },
        line: { color: BORDER, width: 1 },
        rectRadius: 0.08,
      });
      slide3.addText('Belum ada laporan bidang yang dikirim pada periode ini.', {
        x: 1.0,
        y: 2.25,
        w: 11.3,
        h: 0.5,
        fontSize: 14,
        color: MUTED,
        fontFace: 'Calibri',
      });
    } else {
      const snapRows: PptxGenJS.TableRow[] = [
        [
          { text: 'Aplikasi', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
          { text: 'Periode', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
          { text: 'Status', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
          { text: 'Ringkasan Utama', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        ],
      ];
      for (const s of snapshots.slice(0, 8)) {
        snapRows.push([
          { text: s.sourceSystem, options: { bold: true, color: NAVY } },
          { text: s.period, options: { color: INK } },
          { text: s.status, options: { color: INK } },
          { text: formatRingkasPayload(s.summary ?? {}), options: { color: MUTED, fontSize: 10 } },
        ]);
      }
      slide3.addTable(snapRows, {
        x: 0.7,
        y: 1.65,
        w: 11.9,
        fontSize: 11,
        fontFace: 'Calibri',
        border: { type: 'solid', color: BORDER, pt: 0.5 },
        fill: { color: WHITE },
        rowH: 0.52,
        colW: [2.0, 1.8, 1.8, 6.3],
      });
    }
  } else {
    const modRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Modul Sekolah', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Kode', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
        { text: 'Status', options: { bold: true, fill: { color: NAVY }, color: WHITE } },
      ],
      ...accessible.map((m) => [
        { text: MODULE_LABELS[m], options: { bold: true, color: INK } },
        { text: m, options: { color: MUTED } },
        { text: 'Tersedia via SSO', options: { color: ACCENT_GREEN } },
      ]),
    ];
    slide3.addTable(modRows, {
      x: 0.7,
      y: 1.65,
      w: 11.9,
      fontSize: 11,
      fontFace: 'Calibri',
      border: { type: 'solid', color: BORDER, pt: 0.5 },
      fill: { color: WHITE },
      rowH: 0.45,
      colW: [6.0, 2.5, 3.4],
    });
  }

  const buffer = (await pptx.write({ outputType: 'nodebuffer' })) as Buffer;
  const safePeriod = periodLabel.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'content-disposition': `attachment; filename="laporan-humanis-${safePeriod}.pptx"`,
      'cache-control': 'no-store',
    },
  });
}
