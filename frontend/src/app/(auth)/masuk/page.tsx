import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { listModuleRegistry } from '@humanis/backend';
import { DevSessionPanel } from '@/components/auth/dev-session-panel';
import { SsoLoginForm, type DemoAccountHint } from '@/components/auth/sso-login-form';
import { StrukturSekolahRail } from '@/components/landing/struktur-sekolah-rail';
import { getDemoSsoPassword, getServices } from '@/lib/server/services';
import { getCurrentUser } from '@/lib/server/session';

export const metadata: Metadata = {
  title: 'Masuk',
};

const OIDC_CLIENT_LABELS: Readonly<Record<string, string>> = {
  'sentra-tu': 'SENTRA Tata Usaha',
  'tracer-study': 'Tracer Study',
  'epoint-app': 'E-Point',
  'presta-app': 'Presta',
  'riasec-app': 'RIASEC',
  'eraport-app': 'E-Raport',
  'spmb-app': 'SPMB',
};

function safeReturnPath(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  return trimmed;
}

function resolveOidcTargetLabel(returnTo: string | null): string | null {
  if (!returnTo) {
    return null;
  }
  if (returnTo.startsWith('/api/v1/sso/tracer-study')) {
    return 'Tracer Study';
  }
  if (!returnTo.startsWith('/api/oidc/authorize')) {
    return null;
  }
  try {
    const parsed = new URL(returnTo, 'http://localhost');
    const clientId = parsed.searchParams.get('client_id');
    if (!clientId) return 'Aplikasi Bidang';
    return OIDC_CLIENT_LABELS[clientId] ?? clientId;
  } catch {
    return 'Aplikasi Bidang';
  }
}

export default async function MasukPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const returnTo = safeReturnPath(params.returnTo) ?? safeReturnPath(params.next);
  const user = await getCurrentUser();
  if (user) {
    redirect(returnTo ?? (user.roles.includes('SISWA') ? '/siswa' : '/dashboard'));
  }

  const services = getServices();
  const isDemoMode = services.env.nodeEnv !== 'production';
  const harnessEnabled = services.env.devSessionHarnessEnabled;
  const moduleCount = listModuleRegistry().length;
  const storageLabel = services.env.databaseUrl ? 'PostgreSQL Terhubung' : 'Mode Demo Lokal';
  const oidcTargetLabel = resolveOidcTargetLabel(returnTo);
  const struktur = await services.strukturSekolah.listStructure();
  const serverDateLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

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
    <main className="auth-stage flex min-h-screen w-full flex-col items-center justify-center px-3 py-4 sm:px-6 sm:py-8 lg:px-10">
      <div className="w-full max-w-[1060px]">
        <SsoLoginForm
          demoAccounts={demoAccounts}
          demoPassword={getDemoSsoPassword()}
          returnTo={returnTo}
          moduleCount={moduleCount}
          storageLabel={storageLabel}
          oidcTargetLabel={oidcTargetLabel}
          serverDateLabel={serverDateLabel}
        />

        {harnessEnabled ? (
          <div className="mx-auto mt-6 max-w-3xl">
            <DevSessionPanel />
          </div>
        ) : null}

        <div className="neu-card mt-6 overflow-hidden rounded-[28px] border border-surface/90">
          <StrukturSekolahRail initialMembers={[...struktur.members]} />
        </div>
      </div>
    </main>
  );
}
