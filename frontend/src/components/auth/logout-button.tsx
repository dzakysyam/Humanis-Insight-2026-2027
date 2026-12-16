'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch('/api/v1/session', { method: 'DELETE' });
      router.push('/masuk');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={pending}
      className="rounded-lg border border-navy/25 bg-surface px-3.5 py-2 text-sm font-semibold text-navy transition-colors hover:border-navy hover:bg-navy hover:text-cream disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? 'Keluar...' : 'Keluar'}
    </button>
  );
}
