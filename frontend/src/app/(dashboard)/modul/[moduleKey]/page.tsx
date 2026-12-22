import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { MODULE_LABELS, canAccessModule, isModuleKey, listModuleRegistry, type ModuleKey } from '@humanis/backend';
import { FieldFeedbackPanel } from '@/components/integrations/field-feedback-panel';
import { FieldReportsInbox, type InboxSnapshot } from '@/components/integrations/field-reports-inbox';
import { LiveFieldDashboard } from '@/components/integrations/live-field-dashboard';
import { PageHeader, Panel } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { resolveLauncherRegistry, type LauncherModuleKey } from '@/lib/server/app-launcher';
import { getServices } from '@/lib/server/services';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const MODULE_TO_SOURCE: Partial<Record<ModuleKey, string>> = {
  TATA_USAHA: 'SENTRA',
  ALUMNI: 'TRACER_STUDY',
  EPOINT: 'EPOINT',
  PRESTA: 'PRESTA',
  RIASEC: 'RIASEC',
  ERAPORT: 'ERAPORT',
};

async function checkAppHealth(targetUrl: string | null): Promise<boolean> {
  if (!targetUrl || !targetUrl.startsWith('http')) return Boolean(targetUrl);
  try {
    const origin = new URL(targetUrl).origin;
    const res = await fetch(`${origin}/api/v1/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) return true;
    const home = await fetch(origin, { cache: 'no-store', signal: AbortSignal.timeout(1500) });
    return home.ok;
  } catch {
    return false;
  }
}

export default async function ModuleDetailPage({
  params,
}: {
  params: Promise<{ moduleKey: string }>;
}) {
  const { moduleKey } = await params;
  const normalized = moduleKey.toUpperCase();

  if (!isModuleKey(normalized)) {
    notFound();
  }

  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  if (user.roles.includes('SISWA')) {
    redirect('/siswa');
  }

  const entry = listModuleRegistry().find((item) => item.key === normalized);
  if (!entry) {
    notFound();
  }

  const accessible = user.roles.some((role) => canAccessModule(role, normalized));

  if (!accessible) {
    return (
      <>
        <PageHeader
          title={MODULE_LABELS[normalized]}
          description="Halaman ini tidak dapat ditampilkan karena role Anda tidak memiliki akses ke modul tersebut."
        />
        <Panel>
          <div className="flex flex-col gap-3">
            <StatusBadge tone="denied" />
            <p className="text-sm text-muted">
              Penolakan ini diperiksa di server pada setiap permintaan, bukan hanya dengan menyembunyikan
              tautan di menu.
            </p>
            <Link
              href="/modul"
              className="inline-block w-fit rounded-lg border border-line bg-cream px-3 py-2 text-sm font-medium text-ink hover:bg-line"
            >
              Kembali ke Portal Modul
            </Link>
          </div>
        </Panel>
      </>
    );
  }

  const launcher =
    normalized !== 'HUMANIS' ? resolveLauncherRegistry()[normalized as LauncherModuleKey] : null;
  const isExecutive = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN_IT');
  const canDecide = user.roles.includes('KEPALA_SEKOLAH');
  const sourceSystem = MODULE_TO_SOURCE[normalized];

  const [online, allSnapshots] = await Promise.all([
    launcher?.isActive ? checkAppHealth(launcher.targetUrl) : Promise.resolve(false),
    isExecutive && sourceSystem
      ? getServices()
          .fieldIntegrationInbox.listSnapshots(await getSessionToken())
          .catch(() => [] as readonly InboxSnapshot[])
      : Promise.resolve([] as readonly InboxSnapshot[]),
  ]);

  const moduleSnapshots = sourceSystem
    ? allSnapshots.filter((s) => s.sourceSystem === sourceSystem)
    : [];

  return (
    <div className="space-y-5">
      <PageHeader title={`Dashboard ${MODULE_LABELS[normalized]}`} description={entry.description}>
        <div className="flex flex-wrap items-center gap-2">
          {launcher?.isActive ? (
            <StatusBadge
              tone="available"
              label={online ? `Terhubung (${launcher.statusLabel})` : launcher.statusLabel}
            />
          ) : (
            <StatusBadge tone="coming_soon" />
          )}
          {launcher?.isActive && launcher.targetUrl ? (
            <a
              href={launcher.targetUrl}
              target={launcher.isExternal ? '_blank' : undefined}
              rel={launcher.isExternal ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-cream transition hover:bg-navy/90"
            >
              Buka Website {launcher.title} (SSO)
            </a>
          ) : null}
        </div>
      </PageHeader>

      {launcher?.isActive ? (
        <>
          {normalized === 'TATA_USAHA' || normalized === 'EPOINT' || normalized === 'PRESTA' ? (
            <LiveFieldDashboard moduleKey={normalized} title={launcher.title} />
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs font-medium text-muted">Status Integrasi SSO</p>
              <p className="mt-1 text-lg font-bold text-navy">
                {online ? 'Aktif & Terhubung' : 'Tersedia (SSO)'}
              </p>
              <p className="mt-0.5 text-xs text-muted">{launcher.subtitle}</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs font-medium text-muted">Laporan Masuk Bidang</p>
              <p className="tabular mt-1 text-lg font-bold text-navy">{moduleSnapshots.length}</p>
              <p className="mt-0.5 text-xs text-muted">Tersinkronisasi ke Humanis Insight</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-4">
              <p className="text-xs font-medium text-muted">Akses Peran Anda</p>
              <p className="mt-1 text-lg font-bold text-navy">
                {canDecide ? 'Pantau & Validasi Penuh' : 'Operasional Bidang'}
              </p>
              <p className="mt-0.5 text-xs text-muted">Kirim feedback langsung di bawah</p>
            </div>
          </div>

          {isExecutive ? (
            <Panel
              title={`Laporan Masuk dari ${launcher.title}`}
              description="Tinjau laporan terbaru dan kirim keputusan atau catatan revisi langsung ke website bidang."
            >
              <FieldReportsInbox initialSnapshots={moduleSnapshots} canDecide={canDecide} />
            </Panel>
          ) : null}

          <Panel
            title={`Feedback & Tindak Lanjut Bidang ${launcher.title}`}
            description="Komunikasi arahan Kepala Sekolah dan tanggapan bidang terintegrasi langsung ke notifikasi."
          >
            <FieldFeedbackPanel
              moduleKey={normalized}
              moduleLabel={launcher.title}
              isExecutive={isExecutive}
            />
          </Panel>
        </>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Status modul">
            <p className="text-sm text-muted">
              Modul ini sedang dalam tahap persiapan migrasi ke portal SSO SMK Tiara Nusa One.
            </p>
          </Panel>
          <Panel
            title={`Feedback & Persiapan ${MODULE_LABELS[normalized]}`}
            description="Catat arahan atau kebutuhan migrasi untuk bidang ini."
          >
            <FieldFeedbackPanel
              moduleKey={normalized}
              moduleLabel={MODULE_LABELS[normalized]}
              isExecutive={isExecutive}
            />
          </Panel>
        </div>
      )}
    </div>
  );
}
