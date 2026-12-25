'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ModuleKey } from '@humanis/backend';
import type { LiveFieldSummaryPayload } from '@/app/api/v1/live-field-summary/route';
import ActivityRibbon from '@/components/ui/activity-ribbon';

export function LiveFieldDashboard({
  moduleKey,
  title,
}: {
  moduleKey: ModuleKey;
  title: string;
}) {
  const [state, setState] = useState<LiveFieldSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/live-field-summary?moduleKey=${encodeURIComponent(moduleKey)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Summary request failed');
      const body = (await res.json().catch(() => null)) as { data?: LiveFieldSummaryPayload } | null;
      if (!body?.data) throw new Error('Invalid summary');
      setState(body.data);
      setFailed(false);
    } catch {
      setState(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [moduleKey]);

  useEffect(() => {
    const initial = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  if (loading && !state) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm text-muted">Menarik data real-time dari {title}...</p>
      </div>
    );
  }

  if (!state || state.status !== 'available') {
    return (
      <div className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-navy">Koneksi Live {title}</p>
            <p className="mt-1 text-xs text-muted">{failed ? 'Gagal memuat ringkasan. Periksa koneksi dan sesi Anda, lalu muat ulang.' : state?.message || 'Menunggu koneksi layanan bidang.'}</p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="cursor-pointer rounded-lg border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy"
          >
            Muat Ulang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-green/40 px-2.5 py-0.5 text-xs font-semibold text-navy">
            <span className="h-2 w-2 rounded-full bg-[#15803d]" aria-hidden="true" />
            Terhubung Real-Time ke {title}
          </span>
          <span className="text-xs text-muted">
            Diperbarui{' '}
            {new Date(state.fetchedAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              timeZone: 'Asia/Jakarta',
            })}{' '}
            WIB
          </span>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void load()}
          className="cursor-pointer rounded-lg border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-ink hover:border-navy disabled:opacity-60"
        >
          {loading ? 'Menyegarkan...' : 'Muat Ulang Live'}
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {state.kpis.map((item) => (
          <div key={item.label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs font-medium text-muted">{item.label}</p>
            <p className="tabular mt-1 text-xl font-bold text-navy">{item.value}</p>
            <p className="mt-1 text-xs text-muted">{item.sub}</p>
          </div>
        ))}
      </div>

      {state.chartData.length > 0 ? (
        <ActivityRibbon
          label={state.chartLabel}
          unit={state.chartUnit}
          color={state.chartColor}
          height={136}
          strokeWidth={2.25}
          rounded
          showGrid
          showDelta
          showRange
          data={[...state.chartData]}
        />
      ) : null}
    </div>
  );
}
