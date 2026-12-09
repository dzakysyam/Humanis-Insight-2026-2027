import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormGantiSandi } from '@/components/auth/sandi-forms';
import { getServices } from '@/lib/server/services';
import { getCurrentUser } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Ganti kata sandi', robots: { index: false } };
export const dynamic = 'force-dynamic';

function aman(v: string | string[] | undefined): string | null {
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  if (!s || !s.startsWith('/') || s.startsWith('//') || s.includes('\\')) return null;
  return s;
}

export default async function HalamanGantiSandi({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getCurrentUser();
  const q = await searchParams;
  if (!user) redirect(`/masuk?returnTo=${encodeURIComponent('/ganti-sandi')}`);
  const wajib = await getServices().managePassword.mustChangeFor(user.id);
  return <FormGantiSandi wajib={wajib} returnTo={aman(q.returnTo)} />;
}
