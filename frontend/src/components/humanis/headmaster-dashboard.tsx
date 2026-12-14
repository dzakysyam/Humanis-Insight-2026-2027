'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import {
  HUMANIS_VALUE_LABELS,
  SUBMISSION_STATUS_LABELS,
  type HumanisOverview,
} from '@humanis/backend';
import type { InboxSnapshot } from '@/components/integrations/field-reports-inbox';
import { FieldCompliancePanel } from '@/components/humanis/field-compliance-panel';

export type TracerDashboardSummary = {
  readonly totalGraduates: number;
  readonly verifiedCount: number;
  readonly verificationRatePercent: number | null;
};

/** Data server (KPI, laporan, snapshot bidang) dimuat ulang berkala supaya dashboard ikut laporan terbaru. */
const REFRESH_MS = 60_000;

function formatPercent(value: number | null): string {
  return value === null ? 'Belum ada' : `${String(Math.round(value * 10) / 10).replace('.', ',')}%`;
}

function formatJakarta(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso)) + ' WIB';
}

function exportRecapCsv(periodLabel: string, overview: HumanisOverview) {
  const headers = ['Bidang', 'Kode', 'Jumlah KPI', 'Laporan masuk', 'Disetujui', 'Menunggu atau revisi', 'Rata-rata capaian (%)'];
  const rows = overview.fieldRecaps.map((r) => [
    r.fieldName,
    r.fieldCode,
    String(r.totalKpis),
    String(r.submittedCount),
    String(r.approvedCount),
    String(r.pendingOrRevisionCount),
    r.averageProgressPercent === null ? 'Belum ada laporan' : String(r.averageProgressPercent).replace('.', ','),
  ]);
  const escapeCell = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const csv = [
    `"Dashboard Humanis Insight - ${periodLabel}"`,
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dashboard-humanis-insight.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function formatSnapshotMetrics(summary: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof summary.verifiedLetters === 'number') {
    parts.push(`${summary.verifiedLetters} surat terverifikasi`);
  }
  if (typeof summary.submittedLetters === 'number') {
    parts.push(`${summary.submittedLetters} surat diajukan`);
  }
  if (typeof summary.totalGraduates === 'number') {
    parts.push(`${summary.totalGraduates} lulusan`);
  }
  if (typeof summary.verifiedRatePercent === 'number') {
    parts.push(`${String(summary.verifiedRatePercent).replace('.', ',')}% terverifikasi`);
  }
  if (parts.length > 0) return parts.join(' · ');
  if (typeof summary.title === 'string' && summary.title.trim()) return summary.title;
  return 'Ringkasan agregat tersedia di Pusat Laporan';
}

export function HeadmasterDashboard({
  overview,
  fieldSnapshots = [],
  tracerSummary = null,
  generatedAt,
}: {
  overview: HumanisOverview;
  fieldSnapshots?: readonly InboxSnapshot[];
  tracerSummary?: TracerDashboardSummary | null;
  generatedAt?: string;
}) {
  const router = useRouter();
  const sentraCount = fieldSnapshots.filter((s) => s.sourceSystem === 'SENTRA').length;
  const tracerSnapshotsCount = fieldSnapshots.filter((s) => s.sourceSystem === 'TRACER_STUDY').length;
  const selectedPeriod = overview.activePeriod;

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    const timer = window.setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [router]);

  const pendingSubmissions = overview.submissions.filter((sub) => sub.status === 'MENUNGGU_VALIDASI');
  const { summary } = overview;
  const reportedKpiIds = new Set(overview.submissions.map((s) => s.kpiId));
  const notReported = overview.kpis.filter((k) => !reportedKpiIds.has(k.id)).length;
  const recaps = [...overview.fieldRecaps].sort((a, b) => a.fieldName.localeCompare(b.fieldName, 'id'));
  const withData = recaps.filter((r) => r.averageProgressPercent !== null);
  const highest = withData.reduce<(typeof recaps)[number] | null>(
    (best, r) => (!best || (r.averageProgressPercent ?? 0) > (best.averageProgressPercent ?? 0) ? r : best),
    null,
  );
  const empty = recaps.filter((r) => r.averageProgressPercent === null).map((r) => r.fieldName);

  // Donut status laporan KPI periode aktif
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const segments = [
    { key: 'approved', label: 'Disetujui', value: summary.approvedCount, color: '#4E8A3E' },
    { key: 'pending', label: 'Menunggu validasi', value: summary.pendingCount, color: '#123568' },
    { key: 'revision', label: 'Perlu revisi', value: summary.revisionCount, color: '#E88A2E' },
    { key: 'none', label: 'Belum dilaporkan', value: notReported, color: '#C9C2B6' },
  ];
  const segmentTotal = segments.reduce((sum, seg) => sum + seg.value, 0);
  let offset = 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-[30px]">Dashboard Humanis Insight</h1>
          <p className="mt-1 text-sm text-muted">
            Pemantauan indikator kinerja dan kepatuhan laporan seluruh bidang SMK Tiara Nusa One
          </p>
          <p className="mt-1.5 text-xs text-muted">Periode aktif: {selectedPeriod.label}</p>
          {generatedAt ? (
            <p className="mt-0.5 text-xs text-muted">
              Diperbarui {formatJakarta(generatedAt)}, otomatis setiap {REFRESH_MS / 1000} detik
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/v1/humanis/export-pptx?periodId=${encodeURIComponent(selectedPeriod.id)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-xs font-semibold text-cream shadow-sm transition hover:bg-navy/90"
          >
            Unduh Presentasi (.pptx)
          </a>
          <button
            type="button"
            onClick={() => exportRecapCsv(selectedPeriod.label, overview)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:bg-cream"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden="true">
              <path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16" />
            </svg>
            Unduh Excel
          </button>
          <Link
            href="/humanis/persetujuan"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-cream transition-colors hover:bg-navy/90"
          >
            Tindak Lanjut
          </Link>
        </div>
      </header>

      <section aria-label="Ringkasan kinerja periode aktif" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-muted">Rata-rata capaian</p>
          <p className="tabular mt-4 text-3xl font-bold tracking-tight text-navy">{formatPercent(summary.averageProgressPercent)}</p>
          <p className="mt-4 text-xs text-muted">Dari laporan KPI yang sudah masuk</p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-muted">KPI sudah dilaporkan</p>
          <p className="tabular mt-4 text-3xl font-bold tracking-tight text-navy">
            {summary.totalKpis - notReported} / {summary.totalKpis}
          </p>
          <p className="mt-4 text-xs text-muted">{notReported} KPI belum ada laporan</p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-muted">Menunggu validasi</p>
          <p className="tabular mt-4 text-3xl font-bold tracking-tight text-navy">{summary.pendingCount}</p>
          <p className="mt-4 text-xs text-muted">Laporan perlu keputusan Kepala Sekolah</p>
        </div>
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5">
          <p className="text-xs font-medium text-muted">Perlu revisi</p>
          <p className="tabular mt-4 text-3xl font-bold tracking-tight text-orange">{summary.revisionCount}</p>
          <p className="mt-4 text-xs text-muted">Sudah dikembalikan ke bidang</p>
        </div>
      </section>

      <FieldCompliancePanel />

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-line bg-surface p-5 lg:col-span-8">
          <div>
            <h2 className="text-base font-semibold text-navy">Rata-rata capaian per bidang</h2>
            <p className="mt-0.5 text-xs text-muted">{selectedPeriod.label} · skala 0 sampai 100%</p>
          </div>
          {recaps.length === 0 ? (
            <p className="mt-4 rounded-lg border border-line bg-cream p-4 text-sm text-muted">Belum ada bidang dan KPI pada periode aktif.</p>
          ) : (
            <div className="mt-6 overflow-x-auto pb-2">
              <div className="flex h-56 min-w-[560px] items-end justify-between gap-2 px-1">
                {recaps.map((item) => {
                  const pct = item.averageProgressPercent;
                  const barHeightPx = pct === null ? 4 : Math.max(8, Math.round((pct / 100) * 180));
                  return (
                    <div
                      key={item.fieldId}
                      className="flex flex-1 flex-col items-center justify-end gap-2"
                      title={`${item.fieldName}: ${pct === null ? 'belum ada laporan' : `${pct}%`}`}
                    >
                      <span className="tabular text-[11px] font-semibold text-ink">{pct === null ? '-' : `${Math.round(pct)}%`}</span>
                      <div
                        className={`w-7 rounded-t-md transition-all sm:w-8 ${pct === null ? 'bg-line' : pct >= 85 ? 'bg-navy' : pct >= 50 ? 'bg-navy/75' : 'bg-orange'}`}
                        style={{ height: `${barHeightPx}px` }}
                      />
                      <span className="w-full truncate text-center text-[11px] text-muted">{item.fieldCode}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-cream px-3.5 py-2.5 text-xs">
            <span className="font-medium text-ink">
              {highest ? `Tertinggi: ${highest.fieldName} (${formatPercent(highest.averageProgressPercent)})` : 'Belum ada laporan capaian'}
            </span>
            {empty.length > 0 ? <span className="text-muted">Belum ada laporan: {empty.join(', ')}</span> : null}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-line bg-surface p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-navy">Status laporan KPI</h2>
          <div className="mt-4 flex justify-center">
            <div className="relative h-40 w-40">
              <svg
                viewBox="0 0 140 140"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={segments.map((seg) => `${seg.label} ${seg.value}`).join(', ')}
              >
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#E5DFD4" strokeWidth="18" />
                {segmentTotal > 0
                  ? segments.map((seg) => {
                      const len = (seg.value / segmentTotal) * circumference;
                      const el = (
                        <circle
                          key={seg.key}
                          cx="70"
                          cy="70"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="18"
                          strokeDasharray={`${len} ${circumference}`}
                          strokeDashoffset={-offset}
                        />
                      );
                      offset += len;
                      return el;
                    })
                  : null}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular text-2xl font-bold text-navy">{summary.totalKpis}</span>
                <span className="text-[11px] text-muted">KPI aktif</span>
              </div>
            </div>
          </div>
          <ul className="mt-4 space-y-1.5 text-xs">
            {segments.map((seg) => (
              <li key={seg.key} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-ink">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: seg.color }} aria-hidden="true" />
                  {seg.label}
                </span>
                <span className="tabular font-semibold text-ink">{seg.value}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Antrean Tindak Lanjut & Ringkasan Modul Terintegrasi */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 rounded-xl border border-line bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-navy">
                Laporan Menunggu Persetujuan
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Antrean validasi langsung dari Modul Humanis Insight.
              </p>
            </div>
            <Link
              href="/humanis/persetujuan"
              className="text-xs font-semibold text-navy hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          {pendingSubmissions.length === 0 ? (
            <p className="mt-4 rounded-lg border border-line bg-cream p-4 text-sm text-muted">
              Tidak ada laporan yang menunggu persetujuan pada periode ini.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {pendingSubmissions.slice(0, 4).map((sub) => (
                <li
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-cream p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{sub.authorName}</p>
                    <p className="tabular mt-0.5 text-xs text-muted">
                      Progres {sub.progressPercent}% · Nilai {HUMANIS_VALUE_LABELS[sub.humanisValue]} ·{' '}
                      {SUBMISSION_STATUS_LABELS[sub.status]}
                    </p>
                  </div>
                  <Link
                    href="/humanis/persetujuan"
                    className="shrink-0 rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
                  >
                    Review
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 rounded-xl border border-line bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-navy">Status Modul Terhubung</h2>
            <Link href="/modul" className="text-xs font-semibold text-navy hover:underline">
              Portal SSO
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Ringkasan lintas bidang pada platform SSO SMK Tiara Nusa One.
          </p>

          <ul className="mt-4 space-y-2 text-xs">
            <li className="flex items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2.5">
              <Link href="/modul/humanis" className="font-semibold text-navy hover:underline">
                Humanis Insight
              </Link>
              <span className="rounded-full bg-green px-2.5 py-0.5 font-medium text-ink">
                Tersedia
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2.5">
              <Link href="/modul/tata_usaha" className="font-semibold text-navy hover:underline">
                SENTRA Tata Usaha
              </Link>
              <span className="rounded-full bg-green px-2.5 py-0.5 font-medium text-ink">
                {sentraCount > 0 ? `${sentraCount} laporan masuk` : 'Terhubung SSO'}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2.5">
              <Link href="/modul/alumni" className="font-semibold text-navy hover:underline">
                Tracer Study
              </Link>
              {tracerSummary ? (
                <span className="rounded-full bg-green px-2.5 py-0.5 font-medium text-ink">
                  {tracerSummary.totalGraduates} lulusan
                  {tracerSummary.verificationRatePercent !== null
                    ? ` (${String(tracerSummary.verificationRatePercent).replace('.', ',')}% terverifikasi)`
                    : ''}
                </span>
              ) : tracerSnapshotsCount > 0 ? (
                <span className="rounded-full bg-blue px-2.5 py-0.5 font-medium text-ink">
                  {tracerSnapshotsCount} laporan masuk
                </span>
              ) : (
                <span className="rounded-full bg-yellow px-2.5 py-0.5 font-medium text-ink">
                  Layanan offline
                </span>
              )}
            </li>
            <li className="flex items-center justify-between gap-2 rounded-lg border border-line bg-cream px-3 py-2.5">
              <Link href="/modul/presta" className="font-semibold text-navy hover:underline">
                Presta
              </Link>
              <span className="rounded-full bg-lavender px-2.5 py-0.5 font-medium text-ink">
                Portal Eksternal (PHP)
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* Laporan Masuk Lintas Aplikasi Bidang (Live PostgreSQL Inbox) */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-navy">
              Laporan Masuk dari Aplikasi Bidang
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Snapshot berversi yang diterima langsung dari SENTRA, Tracer Study, dan modul sekolah
              lain melalui jalur layanan RS256.
            </p>
          </div>
          <Link
            href="/laporan"
            className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
          >
            Tinjau di Pusat Laporan
          </Link>
        </div>

        {fieldSnapshots.length === 0 ? (
          <p className="mt-4 rounded-lg border border-line bg-cream p-4 text-sm text-muted">
            Belum ada laporan masuk dari aplikasi bidang. Kirim laporan dari SENTRA atau Tracer
            Study untuk memantau ringkasan dan melakukan konfirmasi keputusan di sini.
          </p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {fieldSnapshots.slice(0, 6).map((snap) => (
              <li
                key={snap.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-line bg-cream p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                    {snap.sourceSystem} · v{snap.version}
                  </span>
                  <span className="rounded-full bg-yellow/70 px-2.5 py-0.5 text-[11px] font-medium text-ink">
                    {snap.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Periode {snap.period} ({snap.sourceReportId.slice(0, 12)})
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatSnapshotMetrics(snap.summary)}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {snap.latestDecision
                      ? `Sinkronisasi: ${snap.latestDecision.syncState}`
                      : 'Menunggu peninjauan Kepala Sekolah'}
                  </span>
                  <Link href="/laporan" className="font-semibold text-navy hover:underline">
                    Tinjau &rarr;
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
