import { redirect } from 'next/navigation';
import { listAccessibleModules, listModuleRegistry, MODULE_LABELS } from '@humanis/backend';
import { FieldReportsInbox, type InboxSnapshot } from '@/components/integrations/field-reports-inbox';
import { PageHeader, Panel } from '@/components/ui/page-header';
import { PeriodSelector } from '@/components/reporting/period-selector';
import { getCurrentUser, getSessionToken } from '@/lib/server/session';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export default async function LaporanPage() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  if (user.roles.includes('SISWA')) {
    redirect('/siswa');
  }

  const services = getServices();
  const accessible = listAccessibleModules(user.roles);
  const registry = listModuleRegistry().filter((entry) => accessible.includes(entry.key));
  const canViewInbox = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN_IT');
  const canDecide = user.roles.includes('KEPALA_SEKOLAH');

  let snapshots: readonly InboxSnapshot[] = [];
  if (canViewInbox) {
    const token = await getSessionToken();
    snapshots = await services.fieldIntegrationInbox.listSnapshots(token).catch(() => []);
  }

  const now = new Date();
  const periods = services.listReportingPeriods.execute({
    calendarYear: now.getFullYear(),
    academicYear: `${now.getFullYear()}/${now.getFullYear() + 1}`,
  });

  return (
    <>
      <PageHeader
        title="Pusat Laporan"
        description="Pelaporan berkala untuk modul yang dapat diakses Anda serta kotak masuk laporan lintas bidang"
      >
        <a
          href="/api/v1/humanis/export-pptx"
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-cream shadow-sm transition hover:bg-navy/90"
        >
          Unduh Presentasi (.pptx)
        </a>
        {accessible.includes('HUMANIS') ? (
          <a
            href="/api/v1/humanis/export-xlsx?format=xlsx"
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-cream"
          >
            Unduh Excel (.xlsx)
          </a>
        ) : null}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Pemilih periode"
          description="Frekuensi dan periode laporan"
          className="lg:col-span-2"
        >
          <PeriodSelector
            periods={periods.map((period) => ({
              key: period.key,
              kind: period.kind,
              label: period.label,
              provisional: period.provisional,
            }))}
          />
        </Panel>

        <Panel title="Modul pelapor" description="Hanya modul sesuai akses Anda">
          {registry.length === 0 ? (
            <p className="text-sm text-muted">Belum ada modul yang dapat diakses pada role ini</p>
          ) : (
            <ul className="space-y-2">
              {registry.map((entry) => (
                <li key={entry.key} className="text-sm text-ink">
                  {MODULE_LABELS[entry.key]}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {canViewInbox ? (
        <div className="mt-4">
          <Panel
            title="Kotak masuk laporan bidang"
            description="Keputusan hanya menjadi final setelah dikonfirmasi oleh aplikasi sumber"
          >
            <FieldReportsInbox initialSnapshots={snapshots} canDecide={canDecide} />
          </Panel>
        </div>
      ) : null}
    </>
  );
}
