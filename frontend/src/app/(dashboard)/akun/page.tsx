import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AccountSettingsForm } from '@/components/account/account-settings-form';
import { getCurrentAccountProfile } from '@/lib/server/session';

export const metadata: Metadata = {
  title: 'Pengaturan Akun',
};

export const dynamic = 'force-dynamic';

export default async function AccountSettingsPage() {
  const profile = await getCurrentAccountProfile();
  if (!profile) {
    redirect('/masuk');
  }

  return (
    <>
      <AccountSettingsForm initialProfile={profile} />
      <section className="mx-auto mt-6 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
        <div>
          <h2 className="text-[15px] font-bold text-navy">Kata sandi</h2>
          <p className="text-[13px] text-muted">Ganti kata sandi secara berkala. Lupa? Pakai halaman lupa kata sandi atau minta Admin Sekolah.</p>
        </div>
        <a href="/ganti-sandi" className="rounded-xl bg-navy px-4 py-2 text-[13.5px] font-semibold text-white hover:bg-navy/90">Ubah kata sandi</a>
      </section>
    </>
  );
}
