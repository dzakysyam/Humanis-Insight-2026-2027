import type { ReactNode } from 'react';

function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-line/70 ${className}`} />;
}

function PageHeaderSkeleton({ actions }: { actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-2">
        <Bone className="h-7 w-64 max-w-full" />
        <Bone className="h-4 w-96 max-w-full bg-line/50" />
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Matches HeadmasterDashboard (4 KPI cards, compliance bar, 8/4 chart+donut, 7/5 queue+summary). */
export function HeadmasterDashboardSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-label="Memuat Dashboard Humanis Insight">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <Bone className="h-8 w-72 max-w-full" />
          <Bone className="h-4 w-96 max-w-full bg-line/50" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Bone className="h-9 w-40 rounded-xl bg-navy/20" />
          <Bone className="h-9 w-28 rounded-lg" />
          <Bone className="h-9 w-28 rounded-lg bg-navy/20" />
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5">
            <Bone className="h-3.5 w-28 bg-line/60" />
            <Bone className="mt-4 h-9 w-24" />
            <Bone className="mt-4 h-3 w-40 bg-line/50" />
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <Bone className="h-4 w-52" />
            <Bone className="h-3 w-72 max-w-full bg-line/50" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-7 w-24 rounded-full" />
            <Bone className="h-7 w-24 rounded-full" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-8">
          <Bone className="h-5 w-52" />
          <Bone className="mt-1.5 h-3 w-44 bg-line/50" />
          <div className="mt-4 h-[148px] rounded-xl border border-line/60 bg-cream/60 p-4">
            <div className="flex h-full items-end gap-3">
              {[58, 76, 44, 88, 65, 72].map((h, idx) => (
                <div key={idx} className="flex flex-1 flex-col items-center gap-2">
                  <div className="w-full animate-pulse rounded-t-md bg-navy/15" style={{ height: `${h}%` }} />
                </div>
              ))}
            </div>
          </div>
          <Bone className="mt-4 h-9 w-full rounded-lg bg-cream" />
        </div>

        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-4">
          <Bone className="h-5 w-36" />
          <div className="mt-4 flex justify-center">
            <div className="h-40 w-40 animate-pulse rounded-full border-[18px] border-line/70" />
          </div>
          <div className="mt-4 space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between">
                <Bone className="h-3 w-28 bg-line/60" />
                <Bone className="h-3 w-8" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <Bone className="h-5 w-52" />
            <Bone className="h-3.5 w-20 bg-line/50" />
          </div>
          <div className="mt-4 space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-line bg-cream/70 p-3.5">
                <div className="space-y-1.5">
                  <Bone className="h-4 w-44" />
                  <Bone className="h-3 w-60 max-w-full bg-line/50" />
                </div>
                <Bone className="h-8 w-20 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-5">
          <Bone className="h-5 w-48" />
          <div className="mt-4 space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-lg border border-line bg-cream/70 p-3.5 space-y-1.5">
                <Bone className="h-4 w-36" />
                <Bone className="h-3 w-52 max-w-full bg-line/50" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/** Matches Portal SSO (/modul): top 7/5 pending+recent grid + bottom SSO website cards row. */
export function PortalModulSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6" role="status" aria-busy="true" aria-label="Memuat Portal SSO">
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-surface p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <Bone className="h-5 w-40" />
            <Bone className="h-6 w-32 rounded-full" />
          </div>
          <div className="mt-4 divide-y divide-line">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex items-center gap-3.5">
                  <Bone className="h-10 w-10 rounded-xl bg-cream" />
                  <div className="space-y-1.5">
                    <Bone className="h-4 w-52" />
                    <Bone className="h-3 w-40 bg-line/50" />
                  </div>
                </div>
                <Bone className="h-8 w-20 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <Bone className="h-5 w-32" />
            <Bone className="h-4 w-24 bg-line/50" />
          </div>
          <div className="mt-4 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line bg-cream/60 p-3">
                <Bone className="h-9 w-9 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Bone className="h-3.5 w-32" />
                  <Bone className="h-3 w-44 bg-line/50" />
                </div>
                <Bone className="h-3 w-14 bg-line/50" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center justify-between">
          <div className="space-y-1.5">
            <Bone className="h-5 w-60" />
            <Bone className="h-3.5 w-80 max-w-full bg-line/50" />
          </div>
          <Bone className="h-7 w-32 rounded-full" />
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-3 rounded-2xl bg-navy/12 p-3">
              <Bone className="aspect-square w-full rounded-xl bg-cream" />
              <Bone className="h-9 w-full rounded-xl bg-surface" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Matches LiveFieldDashboard component (status bar + 4 KPI cards + chart ribbon). */
export function LiveFieldDashboardSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label="Memuat ringkasan real-time">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          <Bone className="h-6 w-48 rounded-full" />
          <Bone className="h-4 w-32 bg-line/50" />
        </div>
        <Bone className="h-8 w-32 rounded-lg" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-4">
            <Bone className="h-3 w-24 bg-line/60" />
            <Bone className="mt-2 h-7 w-20" />
            <Bone className="mt-2 h-3 w-32 bg-line/50" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4">
        <Bone className="h-4 w-44" />
        <Bone className="mt-3 h-28 w-full rounded-xl bg-cream/70" />
      </div>
    </div>
  );
}

/** Matches /modul/[moduleKey], /modul/riasec, /modul/alumni. */
export function ModuleFieldDetailSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Memuat detail modul">
      <PageHeaderSkeleton
        actions={
          <>
            <Bone className="h-7 w-28 rounded-full" />
            <Bone className="h-10 w-44 rounded-full bg-navy/20" />
          </>
        }
      />
      <LiveFieldDashboardSkeleton />
      <div className="rounded-xl border border-line bg-surface p-5 space-y-4">
        <div className="space-y-1.5">
          <Bone className="h-5 w-60" />
          <Bone className="h-3.5 w-80 max-w-full bg-line/50" />
        </div>
        <div className="rounded-xl border border-line bg-cream/60 p-4 space-y-3">
          <Bone className="h-4 w-56" />
          <Bone className="h-20 w-full rounded-lg bg-surface" />
          <div className="flex justify-end">
            <Bone className="h-9 w-32 rounded-lg bg-navy/20" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Matches /laporan (PageHeader + export button, 2/1 PeriodSelector + Modul pelapor, Inbox panel). */
export function LaporanPageSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat Pusat Laporan">
      <PageHeaderSkeleton actions={<Bone className="h-9 w-44 rounded-xl bg-navy/20" />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-2 space-y-3">
          <Bone className="h-5 w-36" />
          <Bone className="h-3.5 w-52 bg-line/50" />
          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            <Bone className="h-10 rounded-lg bg-cream" />
            <Bone className="h-10 rounded-lg bg-cream" />
            <Bone className="h-10 rounded-lg bg-cream" />
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 space-y-2.5">
          <Bone className="h-5 w-32" />
          <Bone className="h-3.5 w-44 bg-line/50" />
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-4 w-40 bg-line/60" />
          ))}
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-line bg-surface p-5 space-y-3">
        <Bone className="h-5 w-56" />
        <Bone className="h-3.5 w-80 max-w-full bg-line/50" />
        {[0, 1, 2, 3].map((i) => (
          <Bone key={i} className="h-14 w-full rounded-xl bg-cream" />
        ))}
      </div>
    </div>
  );
}

/** Matches /humanis/* and /modul/humanis workspace views (KPI bar + filter + table). */
export function HumanisWorkspaceSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Memuat ruang kerja Humanis">
      <PageHeaderSkeleton actions={<Bone className="h-9 w-36 rounded-lg bg-navy/20" />} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-line bg-surface p-4">
            <Bone className="h-3 w-24 bg-line/60" />
            <Bone className="mt-2.5 h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Bone className="h-9 w-64 rounded-lg bg-cream" />
          <div className="flex gap-2">
            <Bone className="h-9 w-28 rounded-lg bg-cream" />
            <Bone className="h-9 w-28 rounded-lg bg-cream" />
          </div>
        </div>
        <div className="space-y-2 pt-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} className="h-12 w-full rounded-xl bg-cream" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Matches /akun (UnifiedSettingsStack) and /pengaturan (RBAC Manager). */
export function SettingsStackSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-busy="true" aria-label="Memuat Pengaturan">
      <PageHeaderSkeleton />
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-5 space-y-3">
            <Bone className="h-10 w-10 rounded-xl" />
            <Bone className="h-5 w-44" />
            <Bone className="h-4 w-64 max-w-full bg-line/50" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Matches /siswa (2-col identity & billing + SSO Siswa 2-card grid). */
export function SiswaHomeSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat Beranda Siswa">
      <PageHeaderSkeleton />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
          <Bone className="h-5 w-40" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-1">
              <Bone className="h-3.5 w-28 bg-line/60" />
              <Bone className="h-3.5 w-44 bg-line/40" />
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 space-y-3">
          <Bone className="h-5 w-52" />
          <Bone className="h-6 w-40 rounded-full" />
          <Bone className="h-16 w-full bg-line/40" />
        </div>
      </div>
      <div className="mt-6 rounded-2xl border border-line bg-surface p-5 space-y-4">
        <Bone className="h-5 w-56" />
        <div className="grid max-w-md grid-cols-2 gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col items-center gap-3 rounded-2xl bg-navy/12 p-3">
              <Bone className="aspect-square w-full rounded-xl bg-cream" />
              <Bone className="h-9 w-full rounded-xl bg-surface" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
