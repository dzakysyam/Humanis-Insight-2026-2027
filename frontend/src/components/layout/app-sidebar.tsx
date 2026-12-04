'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import type { NavGroup, NavIconKey } from '@/lib/navigation';
import { useSidebar } from './sidebar-context';

function NavIcon({ icon }: { icon: NavIconKey }) {
  const cls = 'h-[18px] w-[18px] shrink-0';
  switch (icon) {
    case 'humanis':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M12 3a7 7 0 0 0-7 7c0 2.5 1.3 4.6 3.2 5.9V18a1 1 0 0 0 1 1h5.6a1 1 0 0 0 1-1v-2.1A7 7 0 0 0 12 3Z" />
          <path d="M9.5 21h5" />
        </svg>
      );
    case 'folder':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
      );
    case 'graduation':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M2 10 12 5l10 5-10 5-10-5Z" />
          <path d="M6 12v5c2 1.5 10 1.5 12 0v-5" />
        </svg>
      );
    case 'medal':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <circle cx="12" cy="14" r="5" />
          <path d="M9 3h6l-1.5 6h-3L9 3Z" />
        </svg>
      );
    case 'check':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="m8.5 12.5 2.5 2.5 4.5-5" />
        </svg>
      );
    case 'chart':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M4 19h16" />
          <path d="M7 16v-4" />
          <path d="M12 16V9" />
          <path d="M17 16V6" />
        </svg>
      );
    case 'layers':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="m12 4 8 4-8 4-8-4 8-4Z" />
          <path d="m4 12 8 4 8-4" />
          <path d="m4 16 8 4 8-4" />
        </svg>
      );
    case 'users':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 19a6 6 0 0 1 12 0" />
          <circle cx="17" cy="10" r="2.5" />
          <path d="M16 19h5a4 4 0 0 0-4-4" />
        </svg>
      );
    case 'sliders':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M4 7h16" />
          <circle cx="9" cy="7" r="2" fill="currentColor" />
          <path d="M4 12h16" />
          <circle cx="15" cy="12" r="2" fill="currentColor" />
          <path d="M4 17h16" />
          <circle cx="11" cy="17" r="2" fill="currentColor" />
        </svg>
      );
    case 'settings':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17m10-10 2.1-2.1" />
        </svg>
      );
    case 'sso':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="2.5" />
          <circle cx="5" cy="7" r="1.5" />
          <circle cx="19" cy="7" r="1.5" />
          <circle cx="5" cy="17" r="1.5" />
          <circle cx="19" cy="17" r="1.5" />
          <path d="m6.5 8 3.5 2.5m7.5-2.5L14 10.5M6.5 16l3.5-2.5m7.5 2.5L14 13.5" />
        </svg>
      );
    case 'report':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M6 3h9l4 4v14H6V3Z" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      );
    case 'megaphone':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <path d="M4 11v2a1 1 0 0 0 1 1h2l6 4V6L7 10H5a1 1 0 0 0-1 1Z" />
          <path d="M17 9a4 4 0 0 1 0 6" />
        </svg>
      );
    case 'student':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className={cls}
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M5 20a7 7 0 0 1 14 0" />
        </svg>
      );
  }
}

function ChevronsLeftIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m11 17-5-5 5-5" />
      <path d="m18 17-5-5 5-5" />
    </svg>
  );
}

function ChevronsRightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="m13 17 5-5-5-5" />
      <path d="m6 17 5-5-5-5" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px]"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return 'HI';
  }
  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

type ActiveTooltip = {
  id: string;
  label: string;
  top: number;
  left: number;
};

/**
 * Sidebar aplikasi Humanis Insight.
 *
 * Desktop (>= lg): terbuka secara default, tombol chevron ganda kiri meringkas
 * sidebar menjadi kolom ikon dengan tooltip saat hover/fokus, dan tombol chevron
 * ganda kanan di bawah logo memperluasnya kembali.
 * Mobile (< lg): drawer dengan backdrop, ditutup lewat tombol chevron ganda kiri,
 * backdrop, Escape, atau pilihan menu. Daftar menu bisa digulir sampai bawah tanpa
 * scrollbar yang terlihat, sementara header dan area akun tetap menempel.
 */
export function AppSidebar({
  groups,
  displayName,
  roleLabels,
}: {
  groups: readonly NavGroup[];
  displayName: string;
  roleLabels: readonly string[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDesktop, desktopOpen, mobileOpen, toggle, closeMobile } = useSidebar();
  const [loggingOut, setLoggingOut] = useState(false);
  const [tooltip, setTooltip] = useState<ActiveTooltip | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const collapseButtonRef = useRef<HTMLButtonElement | null>(null);
  const expandButtonRef = useRef<HTMLButtonElement | null>(null);
  const pendingFocusRef = useRef<'collapse' | 'expand' | null>(null);

  const isMobileDrawer = isDesktop === false;
  const hiddenOnMobile = isDesktop !== true && !mobileOpen;
  const collapsed = isDesktop === true && !desktopOpen;

  function showTooltip(id: string, label: string, target: HTMLElement) {
    if (!collapsed) return;
    const rect = target.getBoundingClientRect();
    const navRight = navRef.current?.getBoundingClientRect().right ?? rect.right;
    setTooltip({
      id,
      label,
      top: rect.top + rect.height / 2,
      left: Math.max(rect.right, navRight) + 8,
    });
  }

  function clearTooltip(id?: string) {
    setTooltip((current) => {
      if (!current) return null;
      if (id && current.id !== id) return current;
      return null;
    });
  }

  function handleDesktopToggle(event: ReactMouseEvent<HTMLButtonElement>) {
    setTooltip(null);
    // Hanya pindahkan fokus otomatis saat diaktifkan lewat keyboard (detail === 0),
    // sehingga klik mouse tidak memunculkan cincin fokus pada tombol pengganti.
    pendingFocusRef.current = event.detail === 0 ? (desktopOpen ? 'expand' : 'collapse') : null;
    toggle();
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/v1/session', { method: 'DELETE' });
      router.push('/masuk');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  // Pindahkan fokus ke tombol tutup saat drawer dibuka di mobile.
  useEffect(() => {
    if (mobileOpen) {
      closeButtonRef.current?.focus();
    }
  }, [mobileOpen]);

  // Pertahankan fokus keyboard pada tombol ringkas/perluas saat mode desktop berpindah.
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (!target || isDesktop !== true) return;
    pendingFocusRef.current = null;
    window.requestAnimationFrame(() => {
      if (target === 'expand') {
        expandButtonRef.current?.focus();
      } else {
        collapseButtonRef.current?.focus();
      }
    });
  }, [desktopOpen, isDesktop]);

  // Tutup tooltip lewat tombol Escape pada mode ringkas (WCAG 1.4.13).
  useEffect(() => {
    if (!collapsed || !tooltip) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setTooltip(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [collapsed, tooltip]);

  // Jaga fokus Tab tetap di dalam drawer mobile selama drawer terbuka.
  function onNavKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (!mobileOpen || event.key !== 'Tab' || !navRef.current) return;
    const focusables = Array.from(
      navRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null);
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const navState =
    isDesktop === null
      ? undefined
      : isDesktop
        ? desktopOpen
          ? 'open'
          : 'collapsed'
        : mobileOpen
          ? 'open'
          : 'closed';

  const activeTooltip = collapsed ? tooltip : null;
  const accountSummary =
    roleLabels.length > 0 ? `${displayName} (${roleLabels.join(', ')})` : displayName;

  return (
    <>
      {mobileOpen ? (
        <div
          aria-hidden="true"
          data-testid="sidebar-backdrop"
          className="fixed inset-0 z-30 bg-sidebar/60 lg:hidden"
          onClick={() => closeMobile()}
        />
      ) : null}

      <nav
        ref={navRef}
        id="sidebar-navigation"
        aria-label="Navigasi utama"
        data-state={navState}
        inert={hiddenOnMobile && isDesktop === false ? true : undefined}
        onKeyDown={onNavKeyDown}
        {...(mobileOpen ? { role: 'dialog', 'aria-modal': true } : {})}
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-72 max-w-[85vw] flex-col bg-sidebar pb-4 pt-4 text-cream transition-[transform,width] duration-200 ease-out motion-reduce:transition-none lg:sticky lg:top-0 lg:z-auto lg:flex lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:pt-5 ${
          collapsed ? 'px-2.5 lg:w-20' : 'px-4 lg:w-72'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} ${
          hiddenOnMobile ? 'max-lg:invisible' : ''
        }`}
      >
        {collapsed ? (
          <div className="mb-2 flex shrink-0 flex-col items-center gap-1.5 pb-2">
            <div className="flex h-11 items-center justify-center">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1">
                <Image
                  src="/logo-tiara-nusa.jpg"
                  alt="Logo SMK Tiara Nusa"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <button
              ref={expandButtonRef}
              type="button"
              onClick={handleDesktopToggle}
              onMouseEnter={(event) =>
                showTooltip('sidebar-expand-tooltip', 'Perluas sidebar', event.currentTarget)
              }
              onMouseLeave={() => clearTooltip('sidebar-expand-tooltip')}
              onFocus={(event) =>
                showTooltip('sidebar-expand-tooltip', 'Perluas sidebar', event.currentTarget)
              }
              onBlur={() => clearTooltip('sidebar-expand-tooltip')}
              aria-label="Perluas sidebar"
              aria-expanded={false}
              aria-controls="sidebar-navigation"
              aria-describedby={
                activeTooltip?.id === 'sidebar-expand-tooltip'
                  ? 'sidebar-expand-tooltip'
                  : undefined
              }
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-0 bg-transparent text-cream/85 transition-colors hover:bg-sidebar-surface hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              <ChevronsRightIcon />
            </button>
          </div>
        ) : (
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2 border-b border-sidebar-surface pb-4">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1">
                <Image
                  src="/logo-tiara-nusa.jpg"
                  alt="Logo SMK Tiara Nusa"
                  width={36}
                  height={36}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold tracking-tight text-cream">
                  Humanis Insight
                </p>
                <p className="truncate text-xs text-cream/70">SMK Tiara Nusa One</p>
              </div>
            </div>
            <button
              ref={isMobileDrawer ? closeButtonRef : collapseButtonRef}
              type="button"
              onClick={isMobileDrawer ? () => closeMobile() : handleDesktopToggle}
              aria-label={isMobileDrawer ? 'Tutup menu navigasi' : 'Ringkas sidebar'}
              aria-expanded={isMobileDrawer ? undefined : true}
              aria-controls="sidebar-navigation"
              title={isMobileDrawer ? 'Tutup menu navigasi' : 'Ringkas sidebar'}
              className="-mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-cream/85 transition-colors hover:bg-sidebar-surface hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              <ChevronsLeftIcon />
            </button>
          </div>
        )}

        <div
          data-testid="sidebar-scroll"
          tabIndex={0}
          aria-label="Daftar menu"
          onScroll={() => setTooltip(null)}
          className={`sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-lg pb-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
            collapsed ? 'space-y-2.5' : 'space-y-5'
          }`}
        >
          {groups.map((group, groupIndex) => (
            <div key={group.key}>
              {collapsed && groupIndex > 0 ? (
                <div aria-hidden="true" className="mx-auto mb-2.5 w-8 border-t border-cream/15" />
              ) : null}
              <p
                className={
                  collapsed
                    ? 'sr-only'
                    : 'mb-2 px-2 text-[11px] font-semibold tracking-wider text-cream/60'
                }
              >
                {group.key}
              </p>
              <ul className={collapsed ? 'space-y-1.5' : 'space-y-1'}>
                {group.items.map((item) => {
                  const active =
                    pathname === item.href ||
                    (item.href !== '/modul' && pathname.startsWith(`${item.href}/`));
                  const tooltipId = `sidebar-tooltip-${item.href.replace(/[^a-z0-9]+/gi, '-')}`;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => closeMobile()}
                        onMouseEnter={(event) =>
                          showTooltip(tooltipId, item.label, event.currentTarget)
                        }
                        onMouseLeave={() => clearTooltip(tooltipId)}
                        onFocus={(event) => showTooltip(tooltipId, item.label, event.currentTarget)}
                        onBlur={() => clearTooltip(tooltipId)}
                        aria-current={active ? 'page' : undefined}
                        aria-label={collapsed ? item.label : undefined}
                        aria-describedby={activeTooltip?.id === tooltipId ? tooltipId : undefined}
                        className={`relative flex items-center text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
                          collapsed
                            ? 'mx-auto h-11 w-11 justify-center rounded-xl px-0 py-0'
                            : 'min-h-10 gap-2.5 rounded-lg px-3 py-2'
                        } ${
                          active
                            ? collapsed
                              ? 'bg-sidebar-surface font-medium text-pink before:absolute before:bottom-2.5 before:left-0 before:top-2.5 before:w-[3px] before:rounded-r-full before:bg-pink'
                              : 'bg-sidebar-surface font-medium text-cream before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full before:bg-pink'
                            : 'text-cream/80 hover:bg-sidebar-surface hover:text-cream'
                        }`}
                      >
                        <NavIcon icon={item.icon} />
                        <span className={collapsed ? 'sr-only' : 'truncate'}>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {collapsed ? (
          <div className="mt-3 flex shrink-0 flex-col items-center gap-2 border-t border-sidebar-surface pt-3">
            <div
              tabIndex={0}
              aria-label={accountSummary}
              onMouseEnter={(event) =>
                showTooltip('sidebar-account-tooltip', accountSummary, event.currentTarget)
              }
              onMouseLeave={() => clearTooltip('sidebar-account-tooltip')}
              onFocus={(event) =>
                showTooltip('sidebar-account-tooltip', accountSummary, event.currentTarget)
              }
              onBlur={() => clearTooltip('sidebar-account-tooltip')}
              aria-describedby={
                activeTooltip?.id === 'sidebar-account-tooltip'
                  ? 'sidebar-account-tooltip'
                  : undefined
              }
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
            >
              {getInitials(displayName)}
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              onMouseEnter={(event) =>
                showTooltip('sidebar-logout-tooltip', 'Keluar', event.currentTarget)
              }
              onMouseLeave={() => clearTooltip('sidebar-logout-tooltip')}
              onFocus={(event) =>
                showTooltip('sidebar-logout-tooltip', 'Keluar', event.currentTarget)
              }
              onBlur={() => clearTooltip('sidebar-logout-tooltip')}
              disabled={loggingOut}
              aria-label="Keluar"
              aria-describedby={
                activeTooltip?.id === 'sidebar-logout-tooltip'
                  ? 'sidebar-logout-tooltip'
                  : undefined
              }
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent text-cream/85 transition-colors hover:bg-sidebar-surface hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:opacity-50"
            >
              <LogoutIcon />
            </button>
          </div>
        ) : (
          <div className="mt-3 flex shrink-0 items-center justify-between gap-2 rounded-xl bg-sidebar-surface p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-cream">
                {getInitials(displayName)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-cream">{displayName}</p>
                <p className="truncate text-[11px] text-cream/70">{roleLabels.join(', ')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
              className="min-h-9 shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-cream/85 transition-colors hover:bg-sidebar hover:text-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream disabled:opacity-50"
            >
              {loggingOut ? '...' : 'Keluar'}
            </button>
          </div>
        )}
      </nav>

      {activeTooltip ? (
        <div
          id={activeTooltip.id}
          role="tooltip"
          style={{ top: `${activeTooltip.top}px`, left: `${activeTooltip.left}px` }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-sidebar px-3 py-1.5 text-xs font-medium text-cream shadow-lg ring-1 ring-cream/12"
        >
          <span
            aria-hidden="true"
            className="absolute -left-1 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45 bg-sidebar"
          />
          {activeTooltip.label}
        </div>
      ) : null}
    </>
  );
}
