import { redirect } from 'next/navigation';
import { FieldFeedbackPanel } from '@/components/integrations/field-feedback-panel';
import { RiasecBkDashboard } from '@/components/riasec/riasec-bk-dashboard';
import { Panel } from '@/components/ui/page-header';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export default async function RiasecModulePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/masuk?returnTo=/modul/riasec');
  }
  const allowed =
    user.roles.includes('KEPALA_SEKOLAH') ||
    user.roles.includes('ADMIN') ||
    user.roles.includes('BK');
  if (!allowed) {
    redirect('/dashboard');
  }
  const isExecutive = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN');
  return (
    <div className="space-y-6">
      <RiasecBkDashboard />
      <Panel
        title="Feedback & Arahan Bidang RIASEC (BK)"
        description="Arahan Kepala Sekolah dan tanggapan BK terintegrasi ke notifikasi."
      >
        <FieldFeedbackPanel moduleKey="RIASEC" moduleLabel="RIASEC (BK)" isExecutive={isExecutive} />
      </Panel>
    </div>
  );
}
