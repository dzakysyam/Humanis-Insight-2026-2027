'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, useTransition } from 'react';
import {
  ROLE_LABELS,
  SSO_PROVIDER_LABELS,
  type RoleKey,
  type SsoProviderKind,
} from '@humanis/backend';

export type DemoAccountHint = {
  readonly id: string;
  readonly identifier: string;
  readonly identifierKind: 'NIP' | 'NISN';
  readonly displayName: string;
  readonly roles: readonly RoleKey[];
  readonly ssoProvider: SsoProviderKind;
};

type AuthPanelMode = 'login' | 'request';

function SchoolCrestMark() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true" className="h-8 w-8 shrink-0">
      <circle cx="24" cy="24" r="21" fill="#123568" />
      <circle cx="24" cy="24" r="17.5" fill="#FFFDF8" />
      <circle cx="24" cy="22" r="11" fill="#123568" />
      <ellipse cx="24" cy="22" rx="5.5" ry="11" stroke="#E88A2E" strokeWidth="1.6" />
      <path d="M13 22h22M15 17h18M15 27h18" stroke="#FFFDF8" strokeWidth="1.4" />
      <path
        d="M11 32.5c3.8 2.4 8.2 3.5 13 3.5s9.2-1.1 13-3.5"
        stroke="#123568"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function detectIdentifierKind(raw: string): 'NIP Pegawai' | 'NISN Siswa' | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 12) return 'NIP Pegawai';
  if (digits.length >= 8) return 'NISN Siswa';
  return null;
}

function humanizeAuthError(status: number, serverMessage?: string): string {
  if (status === 429) {
    return (
      serverMessage ||
      'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi dengan tenang.'
    );
  }
  if (status === 401) {
    return 'NIP/NISN atau kata sandi belum cocok. Periksa kembali angka identitas atau hubungi Admin Sekolah bila perlu reset.';
  }
  if (status === 403) {
    return 'Akun Anda sedang nonaktif atau belum memiliki izin masuk. Silakan konfirmasi ke Admin Sekolah.';
  }
  if (status >= 500) {
    return 'Server SSO sedang sibuk. Tunggu sebentar lalu coba masuk kembali.';
  }
  return serverMessage || 'Tidak dapat memproses permintaan masuk. Periksa data yang Anda isi.';
}

function subscribeClock(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
}

function getClockSnapshot() {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());
}

const getServerClock = () => '';

export function SsoLoginForm({
  demoAccounts,
  demoPassword,
  returnTo = null,
  moduleCount = 7,
  storageLabel = 'Mode Demo Lokal',
  oidcTargetLabel = null,
  serverDateLabel = '',
}: {
  demoAccounts: readonly DemoAccountHint[];
  demoPassword: string | null;
  returnTo?: string | null;
  moduleCount?: number;
  storageLabel?: string;
  oidcTargetLabel?: string | null;
  serverDateLabel?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthPanelMode>('login');

  // State form masuk
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberSession, setRememberSession] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorBump, setErrorBump] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [pending, startTransition] = useTransition();

  // Data hidup waktu Jakarta via useSyncExternalStore (aman SSR & React 19)
  const liveClock = useSyncExternalStore(subscribeClock, getClockSnapshot, getServerClock);

  // State form ajukan akses
  const [reqName, setReqName] = useState('');
  const [reqIdentifier, setReqIdentifier] = useState('');
  const [reqRole, setReqRole] = useState<'GURU' | 'TATA_USAHA' | 'BK' | 'SISWA'>('GURU');
  const [reqSubmitted, setReqSubmitted] = useState(false);

  const isRequestMode = mode === 'request';
  const busy = submitting || redirecting || pending;
  const detectedKind = detectIdentifierKind(identifier);

  function handlePointerMove(event: React.MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    event.currentTarget.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    event.currentTarget.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
  }

  async function submitCredentials(nextIdentifier: string, nextPassword: string) {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ identifier: nextIdentifier, password: nextPassword }),
      });

      const body = (await response.json().catch(() => null)) as {
        data?: { destination?: string };
        error?: { message?: string };
      } | null;

      if (!response.ok) {
        setError(humanizeAuthError(response.status, body?.error?.message));
        setErrorBump((count) => count + 1);
        return;
      }

      setRedirecting(true);
      const safeReturn =
        returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('\\')
          ? returnTo
          : null;
      if (safeReturn && safeReturn.startsWith('/api/oidc/')) {
        window.location.assign(safeReturn);
        return;
      }

      const destination = safeReturn ?? body?.data?.destination ?? '/dashboard';
      startTransition(() => {
        router.push(destination);
        router.refresh();
      });
    } catch {
      setError('Koneksi ke server sedang terputus. Pastikan jaringan stabil lalu coba lagi.');
      setErrorBump((count) => count + 1);
    } finally {
      setSubmitting(false);
    }
  }

  function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitCredentials(identifier, password);
  }

  function handleRequestSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reqName.trim() || !reqIdentifier.trim()) {
      return;
    }
    setReqSubmitted(true);
  }

  function loginWithDemoAccount(account: DemoAccountHint) {
    if (!demoPassword) {
      return;
    }
    setMode('login');
    setIdentifier(account.identifier);
    setPassword(demoPassword);
    void submitCredentials(account.identifier, demoPassword);
  }

  function switchMode(nextMode: AuthPanelMode) {
    setMode(nextMode);
    setError(null);
    setForgotNotice(false);
    if (nextMode === 'login') {
      setReqSubmitted(false);
    }
  }

  return (
    <div className="w-full space-y-5">
      {/* Kartu utama split dengan kedalaman cahaya & pegas */}
      <div
        onMouseMove={handlePointerMove}
        className="auth-frame animate-auth-in relative w-full overflow-hidden rounded-[28px] border border-surface/90"
      >
        {/* Header visual ringkas khusus mobile (< lg) agar form langsung terlihat */}
        <div className="relative h-36 w-full overflow-hidden sm:h-44 lg:hidden">
          <Image
            src="/images/smk-tiara-nusa-court.jpg"
            alt="Lapangan olahraga dan gedung SMK Tiara Nusa"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy/45 via-navy/35 to-navy/90" />

          <div className="absolute top-3.5 right-3.5 left-3.5 z-10 flex items-center justify-between gap-2">
            <Link
              href="/"
              aria-label="Kembali ke beranda"
              className="spring-press inline-flex h-9 items-center gap-1.5 rounded-full border border-surface/25 bg-sidebar/55 px-3 text-xs font-medium text-surface backdrop-blur-xs hover:bg-sidebar/80"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
              <span>Beranda</span>
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-surface/25 bg-navy/80 px-2.5 py-1 text-[11px] font-medium text-surface backdrop-blur-xs">
              <span className="animate-live-beacon h-2 w-2 rounded-full bg-green" />
              <span>SSO Aktif</span>
            </span>
          </div>

          <div className="absolute right-3.5 bottom-3 left-3.5 z-10 flex items-center gap-3 rounded-2xl border border-surface/20 bg-navy/92 px-3.5 py-2 shadow-md backdrop-blur-xs">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface p-1">
              <SchoolCrestMark />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-tight font-extrabold tracking-wide">
                <span className="text-surface">HUMANIS</span>{' '}
                <span className="text-orange">INSIGHT</span>
              </p>
              <p className="truncate text-[11px] font-medium text-surface/85">
                SMK Tiara Nusa One &bull; {moduleCount} modul &bull; {storageLabel}
              </p>
            </div>
          </div>
        </div>

        {/* Toggle mode mobile (< lg) dengan indikator geser mulus */}
        <div className="relative z-10 px-4 pt-4 sm:px-6 lg:hidden">
          <div
            role="tablist"
            aria-label="Pilih mode autentikasi"
            className="neu-inset relative grid grid-cols-2 rounded-full p-1"
          >
            <span
              aria-hidden="true"
              className={`neu-btn-navy pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-full transition-transform duration-300 ease-[var(--ease-spring)] ${
                isRequestMode ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              role="tab"
              aria-selected={!isRequestMode}
              onClick={() => switchMode('login')}
              className={`relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 ${
                !isRequestMode ? 'text-surface' : 'text-muted hover:text-navy'
              }`}
            >
              Masuk Sistem
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRequestMode}
              onClick={() => switchMode('request')}
              className={`relative z-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors duration-200 ${
                isRequestMode ? 'text-surface' : 'text-muted hover:text-navy'
              }`}
            >
              Ajukan Akses
            </button>
          </div>
        </div>

        {/* Area split dua panel dengan fisika pegas desktop */}
        <div className="relative z-10 min-h-[480px] w-full lg:min-h-[620px]">
          {/* Panel Form 1: Masuk ke Sistem */}
          <div
            aria-hidden={isRequestMode}
            className={`w-full px-5 py-6 transition-all duration-700 ease-[var(--ease-spring-soft)] sm:px-10 sm:py-8 lg:absolute lg:inset-y-0 lg:left-[45%] lg:flex lg:w-[55%] lg:flex-col lg:justify-center lg:px-12 ${
              isRequestMode
                ? 'pointer-events-none hidden opacity-0 lg:flex lg:-translate-x-10 lg:opacity-0'
                : 'translate-x-0 opacity-100'
            }`}
          >
            <div className="mx-auto w-full max-w-[400px]">
              {oidcTargetLabel ? (
                <div className="neu-raised-sm mb-4 flex items-center gap-2.5 rounded-2xl border border-blue/60 bg-surface/85 px-3.5 py-2.5 text-xs text-navy">
                  <span className="animate-live-beacon h-2 w-2 shrink-0 rounded-full bg-orange" />
                  <span>
                    Masuk sekali di sini untuk melanjutkan ke{' '}
                    <strong>{oidcTargetLabel}</strong>.
                  </span>
                </div>
              ) : null}

              <header>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="neu-raised-sm inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-navy">
                    <span className="h-1.5 w-1.5 rounded-full bg-orange" />
                    Gerbang SSO Sekolah
                  </span>
                  {liveClock ? (
                    <span className="tabular text-[11px] font-medium text-muted">
                      {serverDateLabel ? `${serverDateLabel} · ` : ''}
                      {liveClock} WIB
                    </span>
                  ) : null}
                </div>

                <h1 className="animate-kinetic mt-3 text-[24px] leading-tight font-bold tracking-tight text-navy sm:text-[30px]">
                  Selamat Datang Kembali
                </h1>
                <p className="mt-1.5 text-sm text-muted">
                  Belum punya akun aktif?{' '}
                  <button
                    type="button"
                    tabIndex={isRequestMode ? -1 : 0}
                    onClick={() => switchMode('request')}
                    className="font-semibold text-orange transition-colors hover:underline"
                  >
                    Ajukan akses
                  </button>
                </p>
              </header>

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="sso-identifier" className="block text-sm font-semibold text-navy">
                      NIP Pegawai / NISN Siswa
                    </label>
                    {detectedKind ? (
                      <span className="rounded-full bg-blue/45 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                        {detectedKind}
                      </span>
                    ) : null}
                  </div>
                  <input
                    id="sso-identifier"
                    name="identifier"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    required
                    tabIndex={isRequestMode ? -1 : 0}
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Contoh: 9000000000000001"
                    className="neu-inset tabular mt-2 min-h-[48px] w-full rounded-2xl border border-transparent px-4 py-3 text-sm text-ink placeholder:text-muted/65 transition-all duration-200 focus:border-navy/30 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sso-password" className="block text-sm font-semibold text-navy">
                    Kata Sandi
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="sso-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      tabIndex={isRequestMode ? -1 : 0}
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Masukkan kata sandi akun sekolah"
                      className="neu-inset min-h-[48px] w-full rounded-2xl border border-transparent py-3 pr-12 pl-4 text-sm text-ink placeholder:text-muted/65 transition-all duration-200 focus:border-navy/30 focus:outline-none"
                    />
                    <button
                      type="button"
                      tabIndex={isRequestMode ? -1 : 0}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      aria-pressed={showPassword}
                      className="neu-raised-sm spring-press absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-navy"
                    >
                      {showPassword ? (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8a11.05 11.05 0 0 1 5.06-5.94" />
                          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.06 11.06 0 0 1-2.16 3.19" />
                          <path d="M1 1l22 22" />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5 text-sm">
                  <label
                    htmlFor="remember-session"
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-2.5 text-ink select-none"
                  >
                    <input
                      id="remember-session"
                      name="rememberSession"
                      type="checkbox"
                      tabIndex={isRequestMode ? -1 : 0}
                      checked={rememberSession}
                      onChange={(event) => setRememberSession(event.target.checked)}
                      className="h-4 w-4 rounded border-line bg-cream accent-navy"
                    />
                    <span className="text-[13px] text-ink">Ingat sesi di perangkat ini</span>
                  </label>

                  <button
                    type="button"
                    tabIndex={isRequestMode ? -1 : 0}
                    onClick={() => setForgotNotice((prev) => !prev)}
                    className="text-[13px] font-semibold text-orange transition-colors hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>

                {forgotNotice ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="neu-raised-sm animate-auth-in rounded-2xl px-4 py-2.5 text-xs leading-relaxed text-ink"
                  >
                    Hubungi <strong>Admin Sekolah</strong> atau petugas Tata Usaha untuk
                    memverifikasi NIP/NISN dan mengatur ulang kata sandi Anda.
                  </p>
                ) : null}

                {error ? (
                  <div
                    key={errorBump}
                    role="alert"
                    aria-live="polite"
                    className="neu-raised-sm animate-auth-shake flex items-start gap-2.5 rounded-2xl border border-orange/45 bg-surface/90 px-4 py-3 text-xs leading-relaxed font-medium text-ink"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange/15 text-orange">
                      !
                    </span>
                    <span>{error}</span>
                  </div>
                ) : (
                  <p role="alert" aria-live="polite" className="sr-only" />
                )}

                <button
                  type="submit"
                  disabled={busy}
                  tabIndex={isRequestMode ? -1 : 0}
                  className="neu-btn-navy spring-press inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-surface disabled:cursor-not-allowed disabled:opacity-75"
                >
                  {busy ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin rounded-full border-2 border-surface/35 border-t-surface"
                      />
                      <span>
                        {redirecting
                          ? 'Berhasil masuk, mengarahkan...'
                          : 'Memverifikasi akun...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Masuk ke Sistem</span>
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              </form>

              <footer className="mt-6 text-center text-xs text-muted">
                SMK Tiara Nusa One &bull; Jl. Raya Sawangan No. 12, Depok
              </footer>
            </div>
          </div>

          {/* Panel Form 2: Ajukan Akses SSO */}
          <div
            aria-hidden={!isRequestMode}
            className={`w-full px-5 py-6 transition-all duration-700 ease-[var(--ease-spring-soft)] sm:px-10 sm:py-8 lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:w-[55%] lg:flex-col lg:justify-center lg:px-12 ${
              isRequestMode
                ? 'translate-x-0 opacity-100'
                : 'pointer-events-none hidden opacity-0 lg:flex lg:translate-x-10 lg:opacity-0'
            }`}
          >
            <div className="mx-auto w-full max-w-[400px]">
              <header>
                <span className="neu-raised-sm inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold text-navy">
                  Permohonan Akun Internal
                </span>
                <h2 className="mt-3 text-[24px] leading-tight font-bold tracking-tight text-navy sm:text-[30px]">
                  Ajukan Akses SSO
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  Sudah memiliki akun aktif?{' '}
                  <button
                    type="button"
                    tabIndex={isRequestMode ? 0 : -1}
                    onClick={() => switchMode('login')}
                    className="font-semibold text-orange transition-colors hover:underline"
                  >
                    Masuk ke sistem
                  </button>
                </p>
              </header>

              {reqSubmitted ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="neu-raised animate-auth-in mt-6 space-y-3 rounded-2xl p-5"
                >
                  <p className="text-sm font-semibold text-navy">
                    Ringkasan Permohonan Siap Diverifikasi
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    Akun SSO internal SMK Tiara Nusa diaktifkan oleh <strong>Admin Sekolah</strong>{' '}
                    atau <strong>Kepala Sekolah</strong> melalui menu Kelola User dan Akses.
                    Sampaikan identitas berikut ke bagian Tata Usaha:
                  </p>
                  <dl className="neu-inset space-y-1.5 rounded-xl p-3.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Nama</dt>
                      <dd className="font-semibold text-ink">{reqName}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">NIP / NISN</dt>
                      <dd className="tabular font-semibold text-ink">{reqIdentifier}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted">Peran</dt>
                      <dd className="font-semibold text-navy">{ROLE_LABELS[reqRole]}</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      tabIndex={isRequestMode ? 0 : -1}
                      onClick={() => switchMode('login')}
                      className="neu-btn-navy spring-press flex-1 rounded-full px-4 py-2.5 text-xs font-semibold text-surface"
                    >
                      Kembali ke Masuk
                    </button>
                    <button
                      type="button"
                      tabIndex={isRequestMode ? 0 : -1}
                      onClick={() => setReqSubmitted(false)}
                      className="neu-btn-soft spring-press rounded-full px-4 py-2.5 text-xs font-semibold text-navy"
                    >
                      Ubah Data
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="req-name" className="block text-sm font-semibold text-navy">
                      Nama Lengkap
                    </label>
                    <input
                      id="req-name"
                      type="text"
                      required
                      tabIndex={isRequestMode ? 0 : -1}
                      value={reqName}
                      onChange={(event) => setReqName(event.target.value)}
                      placeholder="Contoh: Budi Santoso, S.Pd."
                      className="neu-inset mt-1.5 min-h-[46px] w-full rounded-2xl border border-transparent px-4 py-3 text-sm text-ink placeholder:text-muted/65 focus:border-navy/25 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="req-identifier"
                      className="block text-sm font-semibold text-navy"
                    >
                      NIP Pegawai / NISN Siswa
                    </label>
                    <input
                      id="req-identifier"
                      type="text"
                      inputMode="numeric"
                      required
                      tabIndex={isRequestMode ? 0 : -1}
                      value={reqIdentifier}
                      onChange={(event) => setReqIdentifier(event.target.value)}
                      placeholder="Masukkan NIP atau NISN aktif"
                      className="neu-inset tabular mt-1.5 min-h-[46px] w-full rounded-2xl border border-transparent px-4 py-3 text-sm text-ink placeholder:text-muted/65 focus:border-navy/25 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="req-role" className="block text-sm font-semibold text-navy">
                      Peran yang Diajukan
                    </label>
                    <select
                      id="req-role"
                      tabIndex={isRequestMode ? 0 : -1}
                      value={reqRole}
                      onChange={(event) =>
                        setReqRole(event.target.value as 'GURU' | 'TATA_USAHA' | 'BK' | 'SISWA')
                      }
                      className="neu-inset mt-1.5 min-h-[46px] w-full rounded-2xl border border-transparent px-4 py-3 text-sm text-ink focus:border-navy/25 focus:outline-none"
                    >
                      <option value="GURU">Guru</option>
                      <option value="TATA_USAHA">Tata Usaha</option>
                      <option value="BK">Bimbingan dan Konseling (BK)</option>
                      <option value="SISWA">Siswa</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    tabIndex={isRequestMode ? 0 : -1}
                    className="neu-btn-navy spring-press mt-1 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-surface"
                  >
                    <span>Siapkan Permohonan Akses</span>
                  </button>
                </form>
              )}

              <footer className="mt-6 text-center text-xs text-muted">
                SMK Tiara Nusa One &bull; Jl. Raya Sawangan No. 12, Depok
              </footer>
            </div>
          </div>

          {/* Panel Geser Overlay Desktop dengan kedalaman cahaya & data hidup */}
          <aside
            aria-label="Panel identitas sekolah dan pengalih mode"
            className={`absolute inset-y-0 left-0 z-20 hidden w-[45%] overflow-hidden transition-transform duration-700 ease-[var(--ease-spring-soft)] lg:block ${
              isRequestMode ? 'translate-x-[122.2222%]' : 'translate-x-0'
            }`}
          >
            <Image
              src="/images/smk-tiara-nusa-court.jpg"
              alt="Lapangan olahraga dan gedung SMK Tiara Nusa"
              fill
              priority
              sizes="45vw"
              className={`object-cover object-center transition-transform duration-700 ease-[var(--ease-spring-soft)] ${
                isRequestMode ? 'scale-105' : 'scale-100'
              }`}
            />

            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-navy/70 via-navy/55 to-navy/90" />

            {/* Halo cahaya dan geometri pegas */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-20 -right-20 h-60 w-60 rounded-full border border-surface/20 bg-surface/10 backdrop-blur-[2px] transition-transform duration-700 ease-[var(--ease-spring)] ${
                isRequestMode ? '-translate-x-24 translate-y-6' : 'translate-x-0 translate-y-0'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full border border-orange/25 bg-orange/10 backdrop-blur-[2px] transition-transform duration-700 ease-[var(--ease-spring)] ${
                isRequestMode ? 'translate-x-28 -translate-y-4' : 'translate-x-0 translate-y-0'
              }`}
            />

            <div className="absolute top-6 right-6 left-6 z-20 flex items-center justify-between gap-2">
              <Link
                href="/"
                aria-label="Kembali ke beranda"
                className="spring-press inline-flex h-10 items-center gap-2 rounded-full border border-surface/25 bg-sidebar/45 px-3.5 text-xs font-semibold text-surface backdrop-blur-xs hover:bg-sidebar/75"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M19 12H5" />
                  <path d="m12 19-7-7 7-7" />
                </svg>
                <span>Beranda</span>
              </Link>

              <span className="inline-flex items-center gap-2 rounded-full border border-surface/20 bg-navy/70 px-3 py-1.5 text-[11px] font-medium text-surface backdrop-blur-xs">
                <span className="animate-live-beacon h-2 w-2 rounded-full bg-green" />
                <span>{storageLabel}</span>
              </span>
            </div>

            <div className="relative z-10 flex h-full flex-col justify-between p-8 pt-20">
              <div className="my-auto overflow-hidden">
                <div
                  className={`flex w-[200%] transition-transform duration-700 ease-[var(--ease-spring-soft)] ${
                    isRequestMode ? '-translate-x-1/2' : 'translate-x-0'
                  }`}
                >
                  {/* Slide 1 */}
                  <div className="flex w-1/2 flex-col items-center px-4 text-center">
                    <span className="rounded-full border border-surface/25 bg-surface/10 px-3 py-1 text-[11px] font-semibold text-surface/90 backdrop-blur-xs">
                      {moduleCount} Modul Sekolah Terhubung
                    </span>
                    <h2 className="mt-3 text-2xl font-bold tracking-tight text-surface">
                      Satu Akun untuk Semua Layanan
                    </h2>
                    <p className="mt-2.5 max-w-[270px] text-sm leading-relaxed text-surface/85">
                      Belum memiliki akun SSO SMK Tiara Nusa? Siapkan permohonan akses untuk
                      verifikasi Admin Sekolah.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchMode('request')}
                      className="spring-press mt-6 rounded-full border border-surface/55 bg-surface/15 px-7 py-2.5 text-xs font-bold tracking-wider text-surface uppercase backdrop-blur-xs hover:bg-surface hover:text-navy"
                    >
                      Ajukan Akses
                    </button>
                  </div>

                  {/* Slide 2 */}
                  <div className="flex w-1/2 flex-col items-center px-4 text-center">
                    <span className="rounded-full border border-surface/25 bg-surface/10 px-3 py-1 text-[11px] font-semibold text-surface/90 backdrop-blur-xs">
                      Autentikasi Terpusat
                    </span>
                    <h2 className="mt-3 text-2xl font-bold tracking-tight text-surface">
                      Sudah Punya Akun?
                    </h2>
                    <p className="mt-2.5 max-w-[270px] text-sm leading-relaxed text-surface/85">
                      Masuk dengan NIP pegawai atau NISN siswa untuk mengakses dashboard dan modul
                      Humanis Insight.
                    </p>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="spring-press mt-6 rounded-full border border-surface/55 bg-surface/15 px-7 py-2.5 text-xs font-bold tracking-wider text-surface uppercase backdrop-blur-xs hover:bg-surface hover:text-navy"
                    >
                      Masuk Sistem
                    </button>
                  </div>
                </div>
              </div>

              {/* Banner identitas HUMANIS INSIGHT di bawah */}
              <div className="inline-flex items-center gap-3.5 rounded-2xl border border-surface/25 bg-navy/92 px-4 py-3 shadow-lg backdrop-blur-xs">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface p-1 shadow-xs">
                  <SchoolCrestMark />
                </span>
                <div className="min-w-0">
                  <p className="text-lg leading-tight font-extrabold tracking-wide">
                    <span className="text-surface">HUMANIS</span>{' '}
                    <span className="text-orange">INSIGHT</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-surface/85">
                    SMK Tiara Nusa One &bull; Portal SSO & Monitoring
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Panel Akun Demo Lokal (hanya non-produksi) */}
      {demoAccounts.length > 0 && demoPassword ? (
        <details className="neu-raised mx-auto max-w-3xl rounded-2xl px-5 py-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-navy">
            <span>Akun Demo Lokal (Mode Demo)</span>
            <span className="rounded-full border border-line bg-yellow px-2.5 py-0.5 text-[11px] font-medium text-ink">
              Data Demo
            </span>
          </summary>
          <p className="mt-2.5 text-xs text-muted">
            Pilih akun sintetis di bawah untuk masuk cepat. Kata sandi:{' '}
            <code className="neu-inset rounded-md px-1.5 py-0.5 text-ink">{demoPassword}</code>
          </p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {demoAccounts.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => loginWithDemoAccount(account)}
                  className="neu-btn-soft spring-press flex w-full flex-col items-start rounded-xl px-3.5 py-2.5 text-left hover:text-navy disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="text-xs font-semibold text-navy">
                    {account.roles.map((role) => ROLE_LABELS[role]).join(', ')}
                  </span>
                  <span className="mt-0.5 text-[11px] text-ink">{account.displayName}</span>
                  <span className="tabular mt-1 text-[11px] text-muted">
                    {account.identifierKind}: {account.identifier}
                  </span>
                  <span className="text-[10px] text-muted">
                    {SSO_PROVIDER_LABELS[account.ssoProvider]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
