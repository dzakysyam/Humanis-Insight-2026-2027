'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react';

/**
 * Breakpoint proyek untuk sidebar tetap mengikuti varian `lg` Tailwind (1024px).
 * Di bawahnya sidebar menjadi drawer.
 */
export const SIDEBAR_DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(callback: () => void) {
  const mq = window.matchMedia(SIDEBAR_DESKTOP_QUERY);
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getDesktopSnapshot() {
  return window.matchMedia(SIDEBAR_DESKTOP_QUERY).matches;
}

/** Saat render server lebar layar belum diketahui. */
function getServerDesktopSnapshot(): boolean | null {
  return null;
}

type SidebarContextValue = {
  /** null sebelum hidrasi, true pada desktop, false pada mobile. */
  isDesktop: boolean | null;
  desktopOpen: boolean;
  mobileOpen: boolean;
  toggle: () => void;
  closeMobile: (options?: { restoreFocus?: boolean }) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
};

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar(): SidebarContextValue {
  const value = useContext(SidebarContext);
  if (!value) {
    throw new Error('useSidebar harus dipakai di dalam SidebarProvider');
  }
  return value;
}

/**
 * Status sidebar dashboard.
 *
 * - Desktop: terbuka secara default, diringkas menjadi kolom ikon lewat tombol di header sidebar.
 * - Mobile: tertutup secara default, dibuka sebagai drawer dengan backdrop dan kunci scroll.
 * - Saat ukuran layar berpindah breakpoint, drawer, backdrop, dan kunci scroll dibersihkan.
 */
export function SidebarProvider({ children }: { children: ReactNode }) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const mobileOpenRef = useRef(false);
  useEffect(() => {
    mobileOpenRef.current = mobileOpen;
  }, [mobileOpen]);

  const closeMobile = useCallback((options?: { restoreFocus?: boolean }) => {
    const wasOpen = mobileOpenRef.current;
    setMobileOpen(false);
    if (wasOpen && options?.restoreFocus !== false) {
      // Fokus dikembalikan setelah drawer tidak lagi menangkap fokus.
      window.requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const toggle = useCallback(() => {
    if (window.matchMedia(SIDEBAR_DESKTOP_QUERY).matches) {
      setDesktopOpen((value) => !value);
      return;
    }
    setMobileOpen((value) => !value);
  }, []);

  // Setiap perpindahan breakpoint menutup drawer mobile, sehingga backdrop dan
  // kunci scroll tidak tertinggal saat layar diperbesar lalu diperkecil lagi.
  useEffect(() => {
    const mq = window.matchMedia(SIDEBAR_DESKTOP_QUERY);
    const onChange = () => setMobileOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Kunci scroll halaman belakang hanya saat drawer mobile terbuka.
  const drawerActive = mobileOpen && isDesktop === false;
  useEffect(() => {
    if (!drawerActive) return;
    const html = document.documentElement;
    const previousHtml = html.style.overflow;
    const previousBody = document.body.style.overflow;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = previousHtml;
      document.body.style.overflow = previousBody;
    };
  }, [drawerActive]);

  // Escape menutup drawer mobile dan mengembalikan fokus ke tombol pembuka.
  useEffect(() => {
    if (!drawerActive) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeMobile();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawerActive, closeMobile]);

  const value = useMemo<SidebarContextValue>(
    () => ({ isDesktop, desktopOpen, mobileOpen: drawerActive, toggle, closeMobile, triggerRef }),
    [isDesktop, desktopOpen, drawerActive, toggle, closeMobile],
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

/**
 * Tombol menu di header halaman untuk membuka drawer navigasi pada layar mobile (< lg).
 */
export function SidebarToggle() {
  const { isDesktop, mobileOpen, toggle, triggerRef } = useSidebar();
  const label = 'Buka menu navigasi';

  return (
    <button
      ref={triggerRef}
      type="button"
      onClick={toggle}
      aria-controls="sidebar-navigation"
      aria-expanded={isDesktop === false ? mobileOpen : undefined}
      aria-label={label}
      title={label}
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:border-navy hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy lg:hidden"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="h-5 w-5"
        aria-hidden="true"
      >
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}

export type { SidebarContextValue };
