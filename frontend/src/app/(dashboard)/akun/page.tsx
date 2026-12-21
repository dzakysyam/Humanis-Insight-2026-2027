import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from '@humanis/backend';
import { UnifiedSettingsStack } from '@/components/account/unified-settings-stack';
import { getServices } from '@/lib/server/services';
import { getCurrentAccountProfile, getCurrentUser } from '@/lib/server/session';

export const metadata: Metadata = {
  title: 'Pengaturan',
};

export const dynamic = 'force-dynamic';

export default async function AccountSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string }>;
}) {
  const [profile, user, params] = await Promise.all([
    getCurrentAccountProfile(),
    getCurrentUser(),
    searchParams,
  ]);
  if (!profile || !user) {
    redirect('/masuk');
  }

  const canManageSystem = user.roles.includes('KEPALA_SEKOLAH') || user.roles.includes('ADMIN');
  let overview = null;
  if (canManageSystem) {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    overview = await getServices().humanisService.getOverview(token).catch(() => null);
  }

  const initialScreen =
    params.screen === 'sistem' ? 'sistem' : params.screen === 'akun' ? 'akun' : undefined;

  return (
    <UnifiedSettingsStack
      initialProfile={profile}
      canManageSystem={canManageSystem}
      initialOverview={overview}
      initialScreen={initialScreen}
    />
  );
}
