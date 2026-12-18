'use client';

import { AccountMenu, useProfileShell } from '@/components/account/profile-menu';

export function HeaderProfileMenu({
  displayName,
  roleLabels,
}: {
  displayName: string;
  roleLabels: readonly string[];
}) {
  const { profile, setProfile, presence } = useProfileShell(false);
  const roleText = roleLabels.join(', ');

  return (
    <AccountMenu
      name={displayName}
      role={roleText}
      preview={false}
      profile={profile}
      setProfile={setProfile}
      presence={presence}
      placement="down"
    />
  );
}
