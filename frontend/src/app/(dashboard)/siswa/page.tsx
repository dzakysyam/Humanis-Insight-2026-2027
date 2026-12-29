import { redirect } from 'next/navigation';
import { SSO_PROVIDER_LABELS, type SsoProviderKind } from '@humanis/backend';
import { SsoModuleArtwork } from '@/components/modul/sso-module-artwork';
import { PageHeader, Panel } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { resolveLauncherRegistry } from '@/lib/server/app-launcher';
import { getServices } from '@/lib/server/services';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const TRACER_STUDY_SSO_PATH = '/api/v1/sso/tracer-study';

/**
 * Beranda khusus role Siswa.
 *
 * Akses wajib dibatasi ke identitas dan data milik siswa yang sedang masuk.
 * Halaman ini tidak menampilkan data teman, kinerja guru, laporan internal,
 * atau menu administrasi.
 */
export default async function SiswaPage() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  if (!user.roles.includes('SISWA') || !user.studentId) {
    redirect('/dashboard');
  }

  const account = await getServices().identityRepository.findById(user.id);
  const launcher = resolveLauncherRegistry();
  const studentApps = [
    {
      key: 'ALUMNI' as const,
      title: 'Tracer Study',
      subtitle: 'Biodata & Pelacakan Lulusan',
      href: launcher.ALUMNI.targetUrl ? TRACER_STUDY_SSO_PATH : null,
      statusLabel: launcher.ALUMNI.statusLabel,
    },
    {
      key: 'PRESTA' as const,
      title: 'Presta',
      subtitle: 'Presensi & Kehadiran Siswa',
      href: launcher.PRESTA.targetUrl,
      statusLabel: launcher.PRESTA.statusLabel,
    },
  ] as const;
  const activeCount = studentApps.filter((a) => Boolean(a.href)).length;
  const nisnMasked = account ? `${account.identifier.slice(0, 4)}******` : 'Belum tersedia';
  const ssoLabel =
    user.ssoProvider && user.ssoProvider in SSO_PROVIDER_LABELS
      ? SSO_PROVIDER_LABELS[user.ssoProvider as SsoProviderKind]
      : 'SSO Internal Siswa';

  return (
    <>
      <PageHeader
        title={`Halo, ${user.displayName}`}
        description="Beranda pribadi siswa. Anda hanya dapat melihat informasi yang terhubung dengan akun Anda sendiri."
      >
        <a
          href="/api/v1/humanis/export-pptx"
          className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-3.5 py-2 text-xs font-semibold text-cream shadow-sm transition hover:bg-navy/90"
        >
          Unduh Presentasi (.pptx)
        </a>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Identitas akun saya" description="Data minimum yang diverifikasi oleh server.">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-medium text-ink">Nama lengkap</dt>
              <dd className="text-muted">{user.displayName}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink">NISN (disamarkan)</dt>
              <dd className="tabular text-muted">{nisnMasked}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink">Kelas</dt>
              <dd className="text-muted">{account?.className ?? 'Belum tersedia'}</dd>
            </div>
            <div>
              <dt className="font-medium text-ink">Metode SSO</dt>
              <dd className="text-muted">{ssoLabel}</dd>
            </div>
          </dl>
        </Panel>

        <Panel
          title="Status administrasi dan tagihan"
          description="Ringkasan SPP, biaya SPMB, dan biaya tahunan."
        >
          <div className="space-y-3">
            <StatusBadge tone="unavailable" label="Menunggu konfirmasi scope" />
            <p className="text-sm text-muted">
              Akses melihat tagihan dan riwayat pembayaran untuk role Siswa sedang menunggu
              pengesahan kebijakan sekolah. Data pembayaran siswa lain tidak pernah dapat dibuka
              dari akun ini.
            </p>
          </div>
        </Panel>
      </div>

      {/* Portal SSO Siswa: hanya 2 website selain Humanis Insight (Presta & Tracer Study) */}
      <section
        id="portal-sso"
        aria-labelledby="siswa-sso-heading"
        className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="siswa-sso-heading" className="text-lg font-bold tracking-tight text-navy">
              SSO SMK Tiara Nusa One (Siswa)
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Website sekolah yang dapat Anda akses menggunakan akun SSO Siswa: Presta dan Tracer
              Study.
            </p>
          </div>
          <span className="rounded-full border border-line bg-blue/40 px-3 py-1 text-xs font-semibold text-navy">
            {activeCount} dari {studentApps.length} Aplikasi Aktif
          </span>
        </div>

        <ul className="grid max-w-md grid-cols-2 gap-4">
          {studentApps.map((app) => (
            <li key={app.key} className="flex flex-col">
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-navy p-3 shadow-xs transition-transform duration-200 hover:-translate-y-1">
                <div className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-cream">
                  <SsoModuleArtwork moduleKey={app.key} />
                </div>

                {app.href ? (
                  <a
                    href={app.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full rounded-xl bg-cream py-2 text-center text-xs font-bold text-navy transition-colors hover:bg-surface"
                  >
                    Masuk
                  </a>
                ) : (
                  <span className="w-full rounded-xl border border-cream/30 bg-navy/40 py-2 text-center text-xs font-semibold text-cream/85">
                    Tahap Migrasi
                  </span>
                )}
              </div>

              <div className="mt-2.5 px-1">
                <p className="text-sm font-bold text-navy">{app.title}</p>
                <p className="text-xs text-muted">{app.subtitle}</p>
                <p className="mt-0.5 text-[11px] text-muted">{app.statusLabel}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
