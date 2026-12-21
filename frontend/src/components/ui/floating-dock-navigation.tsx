'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface FloatingDockItem {
  label: string;
  icon: ReactNode;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

export function FloatingDockNav({
  items,
  ariaLabel = 'Navigasi cepat ponsel',
  className,
}: {
  items: readonly FloatingDockItem[];
  ariaLabel?: string;
  className?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (items.length === 0) return null;

  const getScale = (index: number) => {
    if (hoveredIndex === null) return 1;
    const distance = Math.abs(hoveredIndex - index);
    if (distance === 0) return 1.32;
    if (distance === 1) return 1.16;
    if (distance === 2) return 1.06;
    return 1;
  };

  return (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'fixed bottom-4 left-1/2 z-40 -translate-x-1/2 print:hidden lg:hidden',
        className,
      )}
    >
      <div className="rounded-2xl border border-slate-200/70 bg-white/85 p-2 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/85">
        <div className="flex items-end gap-1.5 sm:gap-2">
          {items.map((item, index) => {
            const sharedClass = cn(
              'relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60',
              item.active
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200'
                : 'text-slate-700 hover:bg-slate-100/90 dark:text-slate-200 dark:hover:bg-slate-800/80',
            );
            const sharedStyle = {
              transform: `scale(${getScale(index)})`,
              transformOrigin: 'bottom',
            };
            const inner = (
              <>
                <span className="transition-colors duration-200" aria-hidden="true">
                  {item.icon}
                </span>
                {hoveredIndex === index ? (
                  <span className="pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
                    {item.label}
                    <span className="absolute left-1/2 top-full -mt-px -translate-x-1/2 border-4 border-transparent border-t-slate-900 dark:border-t-slate-100" />
                  </span>
                ) : null}
                {item.active ? (
                  <span
                    className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-blue-600 dark:bg-blue-300"
                    aria-hidden="true"
                  />
                ) : null}
              </>
            );

            if (item.href) {
              const isExternal = /^(https?:\/\/|#)/i.test(item.href) || item.href.startsWith('/#');
              if (isExternal) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    aria-label={item.label}
                    title={item.label}
                    aria-current={item.active ? 'page' : undefined}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => {
                      setHoveredIndex(null);
                      item.onClick?.();
                    }}
                    className={sharedClass}
                    style={sharedStyle}
                  >
                    {inner}
                  </a>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={item.active ? 'page' : undefined}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => setHoveredIndex(null)}
                  className={sharedClass}
                  style={sharedStyle}
                >
                  {inner}
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                aria-label={item.label}
                title={item.label}
                aria-pressed={item.active}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => {
                  setHoveredIndex(null);
                  item.onClick?.();
                }}
                className={sharedClass}
                style={sharedStyle}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
