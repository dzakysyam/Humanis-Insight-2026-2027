'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (items.length === 0 || !mounted) return null;

  const getScale = (index: number) => {
    if (hoveredIndex === null) return 1;
    const distance = Math.abs(hoveredIndex - index);
    if (distance === 0) return 1.32;
    if (distance === 1) return 1.16;
    if (distance === 2) return 1.06;
    return 1;
  };

  const dock = (
    <nav
      aria-label={ariaLabel}
      className={cn(
        'pointer-events-none fixed inset-x-0 z-50 flex justify-center print:hidden lg:hidden',
        className,
      )}
      style={{
        bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
        WebkitTransform: 'translate3d(0, 0, 0)',
        transform: 'translate3d(0, 0, 0)',
      }}
    >
      <div
        className="pointer-events-auto max-w-full rounded-2xl border border-slate-200/70 bg-white/88 p-2 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] dark:border-slate-700/70 dark:bg-slate-900/88"
        style={{
          WebkitBackdropFilter: 'blur(20px) saturate(160%)',
          backdropFilter: 'blur(20px) saturate(160%)',
          WebkitTransform: 'translateZ(0)',
          transform: 'translateZ(0)',
        }}
      >
        <div className="flex items-end gap-1.5 sm:gap-2">
          {items.map((item, index) => {
            const sharedClass = cn(
              'relative flex h-12 w-12 shrink-0 select-none touch-manipulation flex-col items-center justify-center rounded-xl transition-[transform,background-color,color] duration-200 ease-out active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60',
              item.active
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-200'
                : 'text-slate-700 [@media(hover:hover)]:hover:bg-slate-100/90 dark:text-slate-200 dark:[@media(hover:hover)]:hover:bg-slate-800/80',
            );
            const scale = getScale(index);
            const sharedStyle: CSSProperties = {
              transform: scale !== 1 ? `scale(${scale})` : undefined,
              transformOrigin: 'bottom',
              WebkitTapHighlightColor: 'transparent',
              WebkitTouchCallout: 'none',
            };
            const handlePointerEnter = (e: PointerEvent<HTMLElement>) => {
              if (e.pointerType === 'mouse') setHoveredIndex(index);
            };
            const handlePointerLeave = (e: PointerEvent<HTMLElement>) => {
              if (e.pointerType === 'mouse') setHoveredIndex(null);
            };
            const handlePointerCancel = () => setHoveredIndex(null);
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
                    onPointerEnter={handlePointerEnter}
                    onPointerLeave={handlePointerLeave}
                    onPointerCancel={handlePointerCancel}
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
                  onPointerEnter={handlePointerEnter}
                  onPointerLeave={handlePointerLeave}
                  onPointerCancel={handlePointerCancel}
                  onClick={() => {
                    setHoveredIndex(null);
                    item.onClick?.();
                  }}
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
                onPointerEnter={handlePointerEnter}
                onPointerLeave={handlePointerLeave}
                onPointerCancel={handlePointerCancel}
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

  return createPortal(dock, document.body);
}
