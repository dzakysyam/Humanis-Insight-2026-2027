import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DevSessionPanel } from '@/components/auth/dev-session-panel';
import { SsoLoginForm, type DemoAccountHint } from '@/components/auth/sso-login-form';
import { getDemoSsoPassword, getServices } from '@/lib/server/services';
import { getCurrentUser } from '@/lib/server/session';

export const metadata: Metadata = {
  title: 'Masuk',
};

function safeReturnPath(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) {
    return null;
  }
  return raw;
}

export default async function MasukPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnPath(params.returnTo);
  const user = await getCurrentUser();
  if (user) {
    redirect(returnTo ?? (user.roles.includes('SISWA') ? '/siswa' : '/dashboard'));
  }

  const services = getServices();
  const isDemoMode = services.env.nodeEnv !== 'production';
  const harnessEnabled = services.env.devSessionHarnessEnabled;

  let demoAccounts: DemoAccountHint[] = [];
  if (isDemoMode) {
    const accounts = await services.identityRepository.listAccounts();
    const seenKeys = new Set<string>();
    demoAccounts = accounts
      .filter((account) => account.isActive && account.isDemo)
      .filter((account) => {
        const key = `${account.roles[0] ?? ''}:${account.displayName}`;
        if (seenKeys.has(key)) {
          return false;
        }
        seenKeys.add(key);
        return true;
      })
      .map((account) => ({
        id: account.id,
        identifier: account.identifier,
        identifierKind: account.identifierKind,
        displayName: account.displayName,
        roles: account.roles,
        ssoProvider: account.ssoProvider,
      }));
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-cream px-4 py-8 sm:px-6 lg:px-10">
      <div className="w-full max-w-[1040px]">
        <SsoLoginForm
          demoAccounts={demoAccounts}
          demoPassword={getDemoSsoPassword()}
          returnTo={returnTo}
        />

        {harnessEnabled ? (
          <div className="mx-auto mt-6 max-w-3xl">
            <DevSessionPanel />
          </div>
        ) : null}
      </div>
    </main>
  );
}
