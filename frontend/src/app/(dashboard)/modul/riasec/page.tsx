import { redirect } from 'next/navigation';
import { FieldFeedbackPanel } from '@/components/integrations/field-feedback-panel';
import { LiveFieldDashboard } from '@/components/integrations/live-field-dashboard';
import { PageHeader, Panel } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { resolveLauncherRegistry } from '@/lib/server/app-launcher';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export default async function RiasecModulePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/masuk?returnTo=/modul/riasec');
  }
  const allowed =
    user.roles.includes('KEPALA_SEKOLAH') ||
    user.roles.includes('ADMIN_IT') ||
    user.roles.includes('BK');
  if (!allowed) {
    redirect('/dashboard');
  }

  const isExecutive = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN_IT');
  const launcher = resolveLauncherRegistry().RIASEC;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard RIASEC"
        description="Pemantauan asesmen minat, bakat, dan pemetaan karier Holland siswa SMK Tiara Nusa One secara real-time."
      >
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={launcher.targetUrl ? 'available' : 'unavailable'}
            label={launcher.targetUrl ? 'SSO tersedia' : 'SSO belum tersedia'}
          />
          {launcher.targetUrl ? (
            <a
              href={launcher.targetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center rounded-full bg-navy px-4 py-2 text-xs font-semibold text-surface hover:opacity-95"
            >
              Buka Aplikasi RIASEC (SSO)
            </a>
          ) : null}
        </div>
      </PageHeader>

      <LiveFieldDashboard moduleKey="RIASEC" title="Ringkasan Real-Time RIASEC (Minat & Bakat)" />

      <Panel
        title="Feedback & Arahan Bidang RIASEC (BK)"
        description="Arahan Kepala Sekolah dan tanggapan Guru BK terintegrasi ke notifikasi dua arah."
      >
        <FieldFeedbackPanel moduleKey="RIASEC" moduleLabel="RIASEC (BK)" isExecutive={isExecutive} />
      </Panel>
    </div>
  );
}
