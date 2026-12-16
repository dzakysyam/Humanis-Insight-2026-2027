'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AccountMenu, useProfileShell } from '@/components/account/profile-menu';

export function HeaderProfileMenu({
  displayName,
  roleLabels,
}: {
  displayName: string;
  roleLabels: readonly string[];
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const { profile, setProfile, presence } = useProfileShell(false);
  const roleText = roleLabels.join(', ');

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/v1/session', { method: 'DELETE' });
      router.push('/masuk');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <AccountMenu
      name={displayName}
      role={roleText}
      preview={false}
      profile={profile}
      setProfile={setProfile}
      presence={presence}
      placement="down"
      onLogout={loggingOut ? undefined : () => void handleLogout()}
    />
  );
}
