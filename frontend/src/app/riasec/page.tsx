import { redirect } from 'next/navigation';
import { resolveLauncherRegistry } from '@/lib/server/app-launcher';

export const dynamic = 'force-dynamic';

export default async function RiasecRedirectPage() {
  const launcher = resolveLauncherRegistry().RIASEC;
  let origin = 'https://riasec-smktn.vercel.app';
  if (launcher.targetUrl) {
    try {
      origin = new URL(launcher.targetUrl).origin;
    } catch {
      // Gunakan fallback produksi.
    }
  }
  redirect(`${origin}/api/auth/login?returnTo=%2Fasesmen`);
}
