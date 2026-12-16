'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ModuleKey } from '@humanis/backend';
import type { FieldFeedbackRecord } from '@/app/api/v1/feedback/route';

const CATEGORY_META: Record<FieldFeedbackRecord['category'], { label: string; cls: string }> = {
  ARAHAN: { label: 'Arahan Pimpinan', cls: 'bg-blue/40 text-navy' },
  REVISI: { label: 'Catatan Revisi', cls: 'bg-orange/20 text-orange' },
  APRESIASI: { label: 'Apresiasi', cls: 'bg-green/40 text-navy' },
  BALASAN: { label: 'Tanggapan Bidang', cls: 'bg-cream text-ink' },
};

export function FieldFeedbackPanel({
  moduleKey,
  moduleLabel,
  isExecutive,
}: {
  moduleKey: ModuleKey;
  moduleLabel: string;
  isExecutive: boolean;
}) {
  const [items, setItems] = useState<FieldFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<FieldFeedbackRecord['category']>(
    isExecutive ? 'ARAHAN' : 'BALASAN',
  );
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/v1/feedback?moduleKey=${encodeURIComponent(moduleKey)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const body = (await res.json()) as { data?: { items?: FieldFeedbackRecord[] } };
      if (body.data?.items) setItems(body.data.items);
    } finally {
      setLoading(false);
    }
  }, [moduleKey]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 20_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = message.trim();
    if (clean.length < 3) {
      setNotice('Tulis feedback minimal 3 karakter.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/v1/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ moduleKey, category, message: clean }),
      });
      const body = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      if (!res.ok) {
        setNotice(body?.error?.message ?? 'Gagal mengirim feedback.');
        return;
      }
      setMessage('');
      setNotice('Feedback terkirim dan langsung memicu notifikasi pada website bidang terkait.');
      window.dispatchEvent(new CustomEvent('humanis:notifications-refresh'));
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-line bg-cream/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-navy">
            {isExecutive
              ? `Kirim Feedback / Arahan ke Bidang ${moduleLabel}`
              : `Kirim Tanggapan Bidang ${moduleLabel} ke Kepala Sekolah`}
          </p>
          {isExecutive ? (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FieldFeedbackRecord['category'])}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink"
            >
              <option value="ARAHAN">Arahan Pimpinan</option>
              <option value="REVISI">Catatan Revisi</option>
              <option value="APRESIASI">Apresiasi</option>
            </select>
          ) : null}
        </div>
        <textarea
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isExecutive
              ? `Tulis arahan, evaluasi, atau catatan tindak lanjut untuk ${moduleLabel}...`
              : `Tulis laporan tindak lanjut atau balasan untuk Kepala Sekolah...`
          }
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-navy"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {notice ? <p className="text-xs font-medium text-navy">{notice}</p> : <span />}
          <button
            type="submit"
            disabled={busy}
            className="cursor-pointer rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-cream shadow-xs transition hover:bg-navy/90 disabled:opacity-75"
          >
            {busy ? 'Mengirim...' : 'Kirim Feedback'}
          </button>
        </div>
      </form>

      {loading ? (
        <p className="text-xs text-muted">Memuat riwayat feedback...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-muted">
          Belum ada catatan feedback untuk bidang {moduleLabel}.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const badge = CATEGORY_META[item.category] ?? CATEGORY_META.ARAHAN;
            return (
              <li key={item.id} className="rounded-xl border border-line bg-surface p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-navy">{item.authorName}</span>
                    <span className="text-[11px] text-muted">({item.authorRole})</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <span className="tabular text-[11px] text-muted">
                    {new Date(item.createdAt).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      timeZone: 'Asia/Jakarta',
                    })}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">{item.message}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
