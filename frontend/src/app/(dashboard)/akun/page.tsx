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

  return <AccountSettingsForm initialProfile={profile} />;
}
