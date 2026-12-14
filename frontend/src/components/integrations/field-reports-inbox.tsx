'use client';

import { useState } from 'react';

export type InboxSnapshot = {
  readonly id: string;
  readonly sourceSystem: string;
  readonly sourceReportId: string;
  readonly period: string;
  readonly version: number;
  readonly status: string;
  readonly summary: Record<string, unknown>;
  readonly sourceUpdatedAt: string;
  readonly receivedAt: string;
  readonly latestDecision: {
    readonly decisionId: string;
    readonly action: string;
    readonly feedback: string;
    readonly syncState: string;
    readonly attempts: number;
    readonly lastError: string | null;
    readonly confirmedAt: string | null;
  } | null;
};

const SYNC_LABELS: Record<string, string> = {
  PENDING: 'Menunggu konfirmasi bidang',
  CONFIRMED: 'Terkonfirmasi di aplikasi sumber',
  FAILED: 'Gagal terkirim',
  NEEDS_RECONCILIATION: 'Perlu rekonsiliasi',
};

const SUMMARY_FIELD_LABELS: Record<string, string> = {
  verifiedLetters: 'Surat terverifikasi',
  submittedLetters: 'Surat diajukan',
  draftLetters: 'Surat draf',
  totalLetters: 'Total surat',
  totalStudents: 'Total siswa',
  activeStudents: 'Siswa aktif',
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  tanpaKeterangan: 'Tanpa keterangan',
  belum: 'Belum presensi',
  attendanceRate: 'Tingkat kehadiran',
  tingkatKehadiran: 'Tingkat kehadiran',
  totalPayments: 'Total pembayaran',
  verifiedPayments: 'Pembayaran terverifikasi',
  paidAmount: 'Nominal diterima',
  unpaidAmount: 'Nominal tunggakan',
  totalCharges: 'Total tagihan',
  totalViolations: 'Total pelanggaran',
  totalAchievements: 'Total prestasi',
  alumniCount: 'Jumlah alumni',
  respondedCount: 'Sudah mengisi',
  responseRate: 'Tingkat respons',
  period: 'Periode',
  month: 'Bulan',
};

function formatSummaryLabel(key: string): string {
  if (SUMMARY_FIELD_LABELS[key]) return SUMMARY_FIELD_LABELS[key];
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return spaced ? spaced[0]!.toUpperCase() + spaced.slice(1).toLowerCase() : key;
}

function formatSummaryValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'number') return value.toLocaleString('id-ID');
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return `${value.length.toLocaleString('id-ID')} item`;
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return '-';
    return entries.map(([k, v]) => `${formatSummaryLabel(k)}: ${formatSummaryValue(v)}`).join(' · ');
  }
  return String(value);
}

function flattenSummaryEntries(summary: Record<string, unknown>): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [];
  for (const [key, val] of Object.entries(summary)) {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        rows.push({
          label: `${formatSummaryLabel(key)} - ${formatSummaryLabel(subKey)}`,
          value: formatSummaryValue(subVal),
        });
      }
    } else {
      rows.push({
        label: formatSummaryLabel(key),
        value: formatSummaryValue(val),
      });
    }
  }
  return rows;
}

export function FieldReportsInbox({
  initialSnapshots,
  canDecide,
}: {
  initialSnapshots: readonly InboxSnapshot[];
  canDecide: boolean;
}) {
  const [snapshots, setSnapshots] = useState<readonly InboxSnapshot[]>(initialSnapshots);
  const [feedbackById, setFeedbackById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch('/api/v1/integrations/reports', { cache: 'no-store' });
    if (!res.ok) return;
    const body = (await res.json()) as { data?: { snapshots?: InboxSnapshot[] } };
    if (body.data?.snapshots) {
      setSnapshots(body.data.snapshots);
    }
  }

  async function decide(
    snapshot: InboxSnapshot,
    action: 'DISETUJUI' | 'PERLU_REVISI',
    override?: { readonly decisionId: string; readonly feedback: string },
  ) {
    const feedback = (override ? override.feedback : (feedbackById[snapshot.id] ?? '')).trim();
    if (action === 'PERLU_REVISI' && feedback.length < 3) {
      setNotice('Catatan revisi minimal 3 karakter wajib diisi');
      return;
    }

    setBusyId(snapshot.id);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/integrations/reports/decisions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          decisionId: override?.decisionId ?? crypto.randomUUID(),
          sourceSystem: snapshot.sourceSystem,
          reportId: snapshot.sourceReportId,
          expectedVersion: snapshot.version,
          action,
          feedback,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { decision?: { syncState: string; lastError: string | null } };
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setNotice(body?.error?.message ?? 'Gagal mengirim keputusan ke aplikasi bidang');
        return;
      }

      const state = body?.data?.decision?.syncState ?? 'PENDING';
      setNotice(
        state === 'CONFIRMED'
          ? 'Keputusan telah dikonfirmasi oleh aplikasi sumber'
          : body?.data?.decision?.lastError ?? 'Keputusan masih menunggu konfirmasi aplikasi sumber',
      );
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (snapshots.length === 0) {
    return (
      <p className="text-sm text-muted">
        Belum ada snapshot laporan yang dikirim oleh aplikasi bidang
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {notice ? (
        <div
          role="status"
          className="rounded-xl border border-line bg-cream px-4 py-2.5 text-sm text-navy"
        >
          {notice}
        </div>
      ) : null}

      <div className="space-y-3">
        {snapshots.map((snap) => (
          <div
            key={snap.id}
            className="rounded-xl border border-line bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-navy">
                  {snap.sourceSystem} / {snap.sourceReportId.slice(0, 8)} (Versi {snap.version})
                </p>
                <p className="text-xs text-muted">
                  Periode {snap.period} / Diterima {new Date(snap.receivedAt).toLocaleString('id-ID')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-cream px-2.5 py-1 font-medium text-navy">
                  Status: {snap.status}
                </span>
                {snap.latestDecision ? (
                  <span className="rounded-lg bg-cream px-2.5 py-1 font-medium text-ink">
                    {SYNC_LABELS[snap.latestDecision.syncState] ?? snap.latestDecision.syncState}
                  </span>
                ) : null}
              </div>
            </div>

            {(() => {
              const items = flattenSummaryEntries(snap.summary ?? {});
              if (items.length === 0) {
                return (
                  <p className="mt-3 rounded-lg bg-cream/60 px-3 py-2 text-xs text-muted">
                    Tidak ada rincian ringkasan tambahan pada laporan ini.
                  </p>
                );
              }
              return (
                <dl className="mt-3 grid gap-2 rounded-lg bg-cream/60 p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <div key={item.label} className="rounded-md bg-surface/80 px-3 py-2">
                      <dt className="text-[11px] font-medium text-muted">{item.label}</dt>
                      <dd className="tabular mt-0.5 text-sm font-semibold text-navy">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              );
            })()}

            {snap.latestDecision?.lastError ? (
              <p className="mt-2 text-xs text-orange">{snap.latestDecision.lastError}</p>
            ) : null}

            {canDecide && snap.status === 'DIAJUKAN' ? (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                {snap.latestDecision && snap.latestDecision.syncState !== 'CONFIRMED' ? (
                  <button
                    type="button"
                    disabled={busyId === snap.id}
                    onClick={() =>
                      void decide(
                        snap,
                        snap.latestDecision!.action as 'DISETUJUI' | 'PERLU_REVISI',
                        {
                          decisionId: snap.latestDecision!.decisionId,
                          feedback: snap.latestDecision!.feedback,
                        },
                      )
                    }
                    className="rounded-lg bg-orange px-3.5 py-1.5 text-xs font-semibold text-surface disabled:opacity-50"
                  >
                    Konfirmasi ulang
                  </button>
                ) : null}
                <input
                  type="text"
                  value={feedbackById[snap.id] ?? ''}
                  onChange={(e) =>
                    setFeedbackById((prev) => ({ ...prev, [snap.id]: e.target.value }))
                  }
                  placeholder="Catatan review Kepala Sekolah (wajib untuk revisi)"
                  className="flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink"
                />
                <button
                  type="button"
                  disabled={busyId === snap.id}
                  onClick={() => void decide(snap, 'DISETUJUI')}
                  className="rounded-lg bg-navy px-3.5 py-1.5 text-xs font-semibold text-surface disabled:opacity-50"
                >
                  Setujui
                </button>
                <button
                  type="button"
                  disabled={busyId === snap.id}
                  onClick={() => void decide(snap, 'PERLU_REVISI')}
                  className="rounded-lg border border-orange px-3.5 py-1.5 text-xs font-semibold text-orange disabled:opacity-50"
                >
                  Minta Revisi
                </button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
