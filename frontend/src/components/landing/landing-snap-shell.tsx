'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { NavbarLogoSticker } from '@/components/ui/sticker-peel';

export type LandingSectionNavItem = {
  readonly id: string;
  readonly label: string;
};

const LANDING_SECTIONS: readonly LandingSectionNavItem[] = [
  { id: 'tentang', label: 'Tentang' },
  { id: 'fitur', label: 'Fitur Utama' },
  { id: 'nilai-humanis', label: 'Nilai HUMANIS' },
  { id: 'struktur', label: 'Struktur Sekolah' },
  { id: 'modul', label: 'Modul Sekolah' },
];

export function LandingSnapShell({ children }: { children: React.ReactNode }) {
  const [activeId, setActiveId] = useState<string>('tentang');

  const scrollToSection = useCallback((id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    setActiveId(id);
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const sectionElements = LANDING_SECTIONS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (sectionElements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const topEntry = visible[0];
        if (topEntry?.target.id) {
          setActiveId(topEntry.target.id);
        }
      },
      { threshold: [0.2, 0.5, 0.75] },
    );

    for (const el of sectionElements) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-cream text-ink">
      {/* Floating Neumorphic Navbar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 px-4 pt-4 sm:px-6">
        <div className="neu-raised pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full border border-surface/75 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => scrollToSection('tentang')}
            className="flex items-center gap-2.5 text-left"
          >
            <NavbarLogoSticker size={40} />
            <div>
              <p className="text-sm leading-tight font-bold text-navy">
                Humanis <span className="text-orange">Insight</span>
              </p>
              <p className="text-[11px] text-muted">SMK Tiara Nusa One</p>
            </div>
          </button>

          <nav
            aria-label="Navigasi beranda"
            className="neu-inset hidden items-center gap-1 rounded-full p-1 lg:flex"
          >
            {LANDING_SECTIONS.map((section) => {
              const isActive = activeId === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  aria-current={isActive ? 'true' : undefined}
                  className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ${
                    isActive ? 'neu-raised-sm text-navy' : 'text-muted hover:text-navy'
                  }`}
                >
                  {section.label}
                </button>
              );
            })}
          </nav>

          <Link
            href="/masuk"
            className="neu-btn-navy shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-surface transition-all duration-200 sm:px-5 sm:text-sm"
          >
            Masuk Sistem
          </Link>
        </div>
      </header>

      {/* Indikator bagian halaman di sisi kanan (desktop) */}
      <aside
        aria-label="Navigasi bagian halaman"
        className="neu-raised fixed top-1/2 right-5 z-30 hidden -translate-y-1/2 flex-col items-center gap-3 rounded-full border border-surface/75 px-2.5 py-3.5 xl:flex"
      >
        {LANDING_SECTIONS.map((section) => {
          const isActive = activeId === section.id;
          return (
            <button
              key={section.id}
              type="button"
              onClick={() => scrollToSection(section.id)}
              aria-label={`Pindah ke bagian ${section.label}`}
              aria-current={isActive ? 'true' : undefined}
              title={section.label}
              className="group relative flex h-5 w-5 items-center justify-center rounded-full"
            >
              <span
                className={`block rounded-full transition-all duration-300 ${
                  isActive
                    ? 'h-3.5 w-3.5 bg-navy shadow-xs ring-2 ring-orange/70 ring-offset-2 ring-offset-cream'
                    : 'neu-inset h-2.5 w-2.5 group-hover:scale-125 group-hover:bg-navy/50'
                }`}
              />
            </button>
          );
        })}
      </aside>

      <div>{children}</div>
    </div>
  );
}
