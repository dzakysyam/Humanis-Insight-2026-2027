'use client';

import { useCallback, useEffect, useState } from 'react';

type Item = {
  readonly kind: string;
  readonly sourceLabel: string;
  readonly sourceSystem: string | null;
  readonly severity: 'TERLAMBAT' | 'REVISI' | 'BELUM';
  readonly title: string;
  readonly detail: string;
  readonly feedback: string | null;
};
type Feedback = { readonly from: string; readonly title: string; readonly status: string; readonly note: string; readonly at: string };
type Field = {
  readonly fieldCode: string;
  readonly fieldName: string;
  readonly sourceSystems: readonly string[];
  readonly status: 'LENGKAP' | 'TERLAMBAT' | 'REVISI' | 'BELUM';
  readonly items: readonly Item[];
  readonly feedback: readonly Feedback[];
  readonly lastReportAt: string | null;
  readonly reminderEnabled: boolean;
};

/** Status laporan per bidang dihitung ulang di server tiap permintaan; panel menarik data tiap 30 detik. */
const POLL_MS = 30_000;

const STATUS_LABEL: Record<Field['status'], string> = {
  LENGKAP: 'Lengkap',
  TERLAMBAT: 'Terlambat',
  REVISI: 'Perlu revisi',
  BELUM: 'Belum lapor',
};
const STATUS_DOT: Record<Field['status'], string> = {
  LENGKAP: '#4E8A3E',
  TERLAMBAT: '#B42318',
  REVISI: '#B26B1F',
  BELUM: '#8A8F98',
};

function when(iso: string | null) {
  if (!iso) return 'Belum pernah mengirim laporan';
  return `Laporan terakhir ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso))} WIB`;
}

export function FieldCompliancePanel() {
  const [fields, setFields] = useState<readonly Field[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/compliance/overview', { cache: 'no-store' });
      const body = (await res.json().catch(() => null)) as { data?: { fields: Field[]; generatedAt: string }; error?: { message?: string } } | null;
      if (!res.ok || !body?.data) throw new Error(body?.error?.message || 'Status laporan bidang gagal dimuat');
      setFields(body.data.fields);
      setUpdatedAt(body.data.generatedAt);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Status laporan bidang gagal dimuat');
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  async function toggle(field: Field) {
    setSaving(field.fieldCode);
    try {
      const res = await fetch('/api/v1/compliance/reminders', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fieldCode: field.fieldCode, enabled: !field.reminderEnabled }),
      });
      if (!res.ok) throw new Error('Pengaturan pengingat gagal disimpan');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Pengaturan pengingat gagal disimpan');
    } finally {
      setSaving(null);
    }
  }

  const behind = fields?.filter((f) => f.status !== 'LENGKAP').length ?? 0;

  return (
    <section aria-labelledby="kepatuhan-title" className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="kepatuhan-title" className="text-base font-semibold text-navy">
            Kepatuhan laporan bidang
          </h2>
          <p className="mt-0.5 text-xs text-muted">Yang belum dilaporkan dan catatan revisi tiap bidang</p>
        </div>
        {fields ? (
          <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink">
            {behind > 0 ? `${behind} bidang belum lengkap` : 'Semua lengkap'}
          </span>
        ) : null}
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-orange/40 bg-cream p-3 text-sm text-ink">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy">
            Coba lagi
          </button>
        </div>
      ) : null}

      {fields === null && !error ? <p className="mt-4 text-sm text-muted">Memuat status laporan bidang</p> : null}

      {fields && fields.length === 0 ? (
        <p className="mt-4 rounded-lg border border-line bg-cream p-4 text-sm text-muted">Belum ada bidang terdaftar di Humanis.</p>
      ) : null}

      {fields && fields.length > 0 ? (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {fields.map((field) => (
            <li key={field.fieldCode} className="flex flex-col gap-3 rounded-lg border border-line bg-cream p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">{field.fieldName}</p>
                  <p className="text-[11px] text-muted">{when(field.lastReportAt)}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: STATUS_DOT[field.status] }} aria-hidden="true" />
                  {STATUS_LABEL[field.status]}
                </span>
              </div>

              {field.items.length > 0 ? (
                <ul className="space-y-2">
                  {field.items.map((item, i) => (
                    <li key={`${item.kind}-${i}`} className="rounded-md border border-line bg-surface p-2.5">
                      <p className="text-xs font-semibold text-ink">
                        {item.sourceSystem && <span className="mr-2 text-navy">{item.sourceLabel}</span>}
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{item.detail}</p>
                      {item.feedback ? (
                        <p className="mt-1.5 border-l-2 border-line pl-2 text-[11px] text-ink">{item.feedback}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">Semua laporan sudah masuk</p>
              )}

              {field.feedback.length > 0 ? (
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-navy">Feedback terakhir ({field.feedback.length})</summary>
                  <ul className="mt-2 space-y-1.5">
                    {field.feedback.slice(0, 5).map((fb, i) => (
                      <li key={`${fb.at}-${i}`} className="text-[11px] text-ink">
                        <span className="font-semibold">{fb.title}</span>: {fb.note}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              <label className="mt-auto flex min-h-11 cursor-pointer items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink">
                <span>Pengingat ke website bidang</span>
                <input
                  type="checkbox"
                  role="switch"
                  className="h-5 w-9 cursor-pointer accent-navy"
                  checked={field.reminderEnabled}
                  disabled={saving === field.fieldCode}
                  onChange={() => void toggle(field)}
                  aria-label={`Pengingat untuk ${field.fieldName}`}
                />
              </label>
            </li>
          ))}
        </ul>
      ) : null}

      {updatedAt ? (
        <p className="mt-3 text-[11px] text-muted">
          Diperbarui {new Intl.DateTimeFormat('id-ID', { timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(updatedAt))} WIB
        </p>
      ) : null}
    </section>
  );
}
