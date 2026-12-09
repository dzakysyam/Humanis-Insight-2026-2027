import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  canAccessModule,
  listModuleRegistry,
} from '@humanis/backend';
import { SsoModuleArtwork } from '@/components/modul/sso-module-artwork';
import {
  resolveAppEnvironment,
  resolveLauncherRegistry,
  type LauncherModuleKey,
} from '@/lib/server/app-launcher';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME } from '@humanis/backend';
import { getCurrentUser } from '@/lib/server/session';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

type PendingAction = { count: number; title: string; subtitle: string; cta: string; href: string };
type RecentItem = { key: string; title: string; subtitle: string; time: string; code: string };

const SOURCE_LABEL: Record<string, string> = {
  SENTRA: 'SENTRA Tata Usaha',
  TRACER_STUDY: 'Tracer Study',
  EPOINT: 'E-Point',
};

function relativeTime(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Kemarin' : `${days} hari lalu`;
}

function formatIndonesianDate(now: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
}

/**
 * Portal SSO SMK Tiara Nusa One.
 *
 * Humanis Insight bertindak sebagai portal SSO menuju aplikasi/website sekolah lainnya,
 * sehingga daftar "Website yang Bisa Anda Akses" hanya menampilkan modul tujuan selain Humanis.
 */
export default async function ModulPage() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  if (user.roles.includes('SISWA')) {
    redirect('/siswa');
  }

  const now = new Date();
  const dateLabel = formatIndonesianDate(now);
  const appEnv = resolveAppEnvironment();
  const launcherRegistry = resolveLauncherRegistry();

  // Saring hanya modul website tujuan (tanpa HUMANIS) yang boleh diakses role pengguna
  const accessibleWebsites = listModuleRegistry()
    .filter((entry): entry is typeof entry & { key: LauncherModuleKey } => {
      if (entry.key === 'HUMANIS') {
        return false;
      }
      return user.roles.some((role) => canAccessModule(role, entry.key));
    })
    .sort((a, b) => launcherRegistry[a.key].order - launcherRegistry[b.key].order);

  // Data nyata: antrean Humanis dan laporan terbaru dari website bidang (tanpa data contoh)
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const canSeeHumanis = user.roles.some((role) => canAccessModule(role, 'HUMANIS'));
  const isHead = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN');
  const [overview, snapshots] = await Promise.all([
    canSeeHumanis ? getServices().humanisService.getOverview(token).catch(() => null) : Promise.resolve(null),
    isHead ? getServices().fieldIntegrationInbox.listSnapshots(token).catch(() => []) : Promise.resolve([]),
  ]);
  const pendingActions: PendingAction[] = [];
  if (overview) {
    if (overview.canReview && overview.summary.pendingCount > 0) {
      pendingActions.push({ count: overview.summary.pendingCount, title: 'Laporan KPI menunggu validasi', subtitle: `Periode ${overview.activePeriod.label}`, cta: 'Validasi', href: '/humanis/persetujuan' });
    }
    const reported = new Set(overview.submissions.map((sub) => sub.kpiId));
    const missing = overview.kpis.filter((kpi) => !reported.has(kpi.id)).length;
    if (missing > 0) {
      pendingActions.push({ count: missing, title: overview.canReview ? 'KPI bidang belum dilaporkan' : 'KPI Anda belum dilaporkan', subtitle: `Periode ${overview.activePeriod.label}`, cta: overview.canReview ? 'Pantau' : 'Laporkan', href: overview.canReview ? '/dashboard' : '/modul/humanis' });
    }
    const revisions = overview.submissions.filter((sub) => sub.status === 'PERLU_REVISI').length;
    if (revisions > 0) {
      pendingActions.push({ count: revisions, title: 'Laporan perlu revisi', subtitle: 'Sudah dikembalikan dengan catatan Kepala Sekolah', cta: 'Lihat', href: '/humanis/persetujuan' });
    }
  }
  const waitingSnapshots = snapshots.filter((snap) => snap.status === 'DIAJUKAN').length;
  if (waitingSnapshots > 0) {
    pendingActions.push({ count: waitingSnapshots, title: 'Laporan website bidang menunggu keputusan', subtitle: 'Dari SENTRA, Tracer Study, dan E-Point', cta: 'Tinjau', href: '/laporan' });
  }
  const recentItems: RecentItem[] = snapshots.slice(0, 4).map((snap) => ({
    key: snap.id,
    title: SOURCE_LABEL[snap.sourceSystem] ?? snap.sourceSystem,
    subtitle: typeof snap.summary.title === 'string' && snap.summary.title ? snap.summary.title : `Laporan periode ${snap.period}, versi ${snap.version}`,
    time: relativeTime(snap.receivedAt, now),
    code: (SOURCE_LABEL[snap.sourceSystem] ?? snap.sourceSystem).slice(0, 2).toUpperCase(),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Baris atas: Perlu tindakan Anda & Terakhir dibuka */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Perlu tindakan Anda */}
        <section
          aria-labelledby="pending-actions-heading"
          className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 lg:col-span-7"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex h-4 w-4 items-center justify-center rounded-full bg-orange/20"
                >
                  <span className="h-2 w-2 rounded-full bg-orange" />
                </span>
                <h2 id="pending-actions-heading" className="text-base font-bold text-navy">
                  Perlu tindakan Anda
                </h2>
              </div>

              <span className="rounded-full border border-orange/30 bg-cream px-3 py-0.5 text-xs font-semibold text-orange">
                {pendingActions.length} tindakan tertunda
              </span>
            </div>

            {pendingActions.length === 0 ? (
              <p className="mt-4 rounded-xl border border-line bg-cream/45 px-3.5 py-3 text-sm text-muted">
                Tidak ada tindakan tertunda saat ini.
              </p>
            ) : null}
            <ul className="mt-4 divide-y divide-line">
              {pendingActions.map((item) => (
                <li
                  key={item.title}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="tabular flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-cream text-sm font-bold text-navy">
                      {item.count}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy">{item.title}</p>
                      <p className="text-xs text-muted">{item.subtitle}</p>
                    </div>
                  </div>

                  <Link
                    href={item.href}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-orange/35 bg-cream px-3.5 py-1.5 text-xs font-semibold text-orange transition-colors hover:bg-orange hover:text-surface"
                  >
                    <span>{item.cta}</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-4 border-t border-line pt-3 text-[11px] text-muted">
            Sumber: Humanis Insight &bull; Diperbarui {dateLabel}
          </p>
        </section>

        {/* Terakhir dibuka */}
        <section
          aria-labelledby="recent-opened-heading"
          className="rounded-2xl border border-line bg-surface p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 text-navy"
                aria-hidden="true"
              >
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
                <path d="M12 7v5l3 2" />
              </svg>
              <h2 id="recent-opened-heading" className="text-base font-bold text-navy">
                Laporan bidang terbaru
              </h2>
            </div>

            <Link
              href="/laporan"
              className="text-xs font-semibold text-muted transition-colors hover:text-navy"
            >
              Riwayat Penuh
            </Link>
          </div>

          {recentItems.length === 0 ? (
            <p className="mt-4 rounded-xl border border-line bg-cream/45 px-3.5 py-3 text-sm text-muted">
              {isHead ? 'Belum ada laporan masuk dari website bidang.' : 'Laporan website bidang hanya tampil untuk Kepala Sekolah dan Admin.'}
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {recentItems.map((item) => (
                <li key={item.key}>
                  <Link
                    href="/laporan"
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-cream/45 px-3.5 py-2.5 transition-colors hover:border-navy/35 hover:bg-cream"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue/40 text-xs font-bold text-navy">
                        {item.code}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy">{item.title}</p>
                        <p className="truncate text-xs text-muted">{item.subtitle}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                      {item.time}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Daftar Website yang Bisa Anda Akses (tanpa Humanis Insight) */}
      <section aria-labelledby="accessible-websites-heading" className="space-y-4 pt-1">
        <div>
          <h2
            id="accessible-websites-heading"
            className="text-lg font-bold tracking-tight text-navy"
          >
            Website yang Bisa Anda Akses
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Hanya modul sesuai kewenangan Anda yang ditampilkan · Lingkungan:{' '}
            <strong className="text-navy">{appEnv}</strong> (aplikasi belum dimigrasikan tidak
            diarahkan ke server produksi sekolah).
          </p>
        </div>

        {accessibleWebsites.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Belum ada portal website eksternal yang ditugaskan kepada role Anda.
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {accessibleWebsites.map((entry) => {
              const meta = launcherRegistry[entry.key];
              return (
                <li key={entry.key} className="flex flex-col">
                  <div className="flex flex-col items-center gap-3 rounded-2xl bg-navy p-3 shadow-xs transition-transform duration-200 hover:-translate-y-1">
                    <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-cream">
                      <SsoModuleArtwork moduleKey={entry.key} />
                    </div>

                    {meta.targetUrl ? (
                      <a
                        href={meta.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full rounded-xl bg-cream py-2 text-center text-xs font-bold text-navy transition-colors hover:bg-surface"
                      >
                        Masuk
                      </a>
                    ) : (
                      <Link
                        href={`/modul/${entry.key.toLowerCase()}`}
                        className="w-full rounded-xl border border-cream/30 bg-navy/40 py-2 text-center text-xs font-semibold text-cream transition-colors hover:bg-navy/70"
                      >
                        Detail Migrasi
                      </Link>
                    )}
                  </div>

                  <div className="mt-2.5 px-1">
                    <p className="text-sm font-bold text-navy">{meta.title}</p>
                    <p className="text-xs text-muted">{meta.subtitle}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-muted">{meta.statusLabel}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
