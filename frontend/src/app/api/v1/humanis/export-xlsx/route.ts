import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { listAccessibleModules } from '@humanis/backend';
import { getServices } from '@/lib/server/services';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

function csvEscape(value: string): string {
  if (/[",\r\n;]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * GET /api/v1/humanis/export-xlsx?format=xlsx|csv&periodId=...
 * Ekspor rekap Humanis Insight dalam format Excel (.xlsx, default) atau CSV.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: { message: 'Sesi tidak ditemukan.' } }, { status: 401 });
  }
  if (user.roles.includes('SISWA')) {
    return NextResponse.json({ error: { message: 'Role Siswa tidak memiliki akses rekap KPI.' } }, { status: 403 });
  }

  const accessible = listAccessibleModules(user.roles);
  if (!accessible.includes('HUMANIS')) {
    return NextResponse.json({ error: { message: 'Modul Humanis tidak tersedia untuk role Anda.' } }, { status: 403 });
  }

  const token = await getSessionToken();
  const url = new URL(request.url);
  const periodId = url.searchParams.get('periodId') || undefined;
  const format = url.searchParams.get('format')?.toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const services = getServices();

  const canViewInbox = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN_IT');
  const [overview, snapshots] = await Promise.all([
    services.humanisService.getOverview(token, periodId),
    canViewInbox ? services.fieldIntegrationInbox.listSnapshots(token).catch(() => []) : Promise.resolve([]),
  ]);

  const safePeriod = overview.activePeriod.label.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
  const headers = [
    'Bidang',
    'Kode',
    'Jumlah KPI',
    'Laporan Masuk',
    'Disetujui',
    'Menunggu / Revisi',
    'Rata-rata Capaian (%)',
  ];

  const rows = overview.fieldRecaps.map((r) => [
    r.fieldName,
    r.fieldCode,
    r.totalKpis,
    r.submittedCount,
    r.approvedCount,
    r.pendingOrRevisionCount,
    r.averageProgressPercent === null ? 'Belum ada laporan' : r.averageProgressPercent,
  ]);

  if (format === 'csv') {
    const csv = [
      `"Dashboard Humanis Insight - ${overview.activePeriod.label}"`,
      headers.map(csvEscape).join(','),
      ...rows.map((row) => row.map((cell) => csvEscape(String(cell))).join(',')),
    ].join('\r\n');
    return new NextResponse(`\uFEFF${csv}`, {
      status: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="rekap-humanis-${safePeriod}.csv"`,
        'cache-control': 'no-store',
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'Humanis Insight SMK Tiara Nusa One';
  wb.created = new Date();

  const wsBidang = wb.addWorksheet('Ringkasan_Bidang');
  wsBidang.addRow(headers);
  const head1 = wsBidang.getRow(1);
  head1.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };
  for (const r of rows) wsBidang.addRow(r);
  wsBidang.columns = [
    { width: 28 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
    { width: 18 },
    { width: 22 },
  ];
  wsBidang.views = [{ state: 'frozen', ySplit: 1 }];

  const wsKpi = wb.addWorksheet('Daftar_KPI');
  wsKpi.addRow(['Judul Indikator', 'Target', 'Bobot (%)', 'Prioritas', 'Frekuensi', 'PIC']);
  const head2 = wsKpi.getRow(1);
  head2.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };
  for (const kpi of overview.kpis) {
    wsKpi.addRow([
      kpi.title,
      `${kpi.targetOperator} ${kpi.targetValue} ${kpi.unit}`.trim(),
      kpi.weightPercent,
      kpi.priority,
      kpi.frequency,
      kpi.picDisplayName,
    ]);
  }
  wsKpi.columns = [
    { width: 42 },
    { width: 20 },
    { width: 12 },
    { width: 12 },
    { width: 14 },
    { width: 24 },
  ];
  wsKpi.views = [{ state: 'frozen', ySplit: 1 }];

  if (canViewInbox) {
    const wsSnap = wb.addWorksheet('Laporan_Bidang');
    wsSnap.addRow(['Aplikasi', 'Periode', 'Versi', 'Status', 'ID Laporan']);
    const head3 = wsSnap.getRow(1);
    head3.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF123568' } };
    for (const s of snapshots) {
      wsSnap.addRow([s.sourceSystem, s.period, s.version, s.status, s.sourceReportId]);
    }
    wsSnap.columns = [{ width: 20 }, { width: 18 }, { width: 10 }, { width: 18 }, { width: 28 }];
    wsSnap.views = [{ state: 'frozen', ySplit: 1 }];
  }

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    status: 200,
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="rekap-humanis-${safePeriod}.xlsx"`,
      'cache-control': 'no-store',
    },
  });
}
