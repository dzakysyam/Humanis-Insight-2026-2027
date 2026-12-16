'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export function NavProgress({ color = '#123568' }: { color?: string }) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<'idle' | 'active' | 'done'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setPhase((prev) => (prev === 'active' ? 'done' : 'idle'));
    const doneTimer = window.setTimeout(() => setPhase('idle'), 260);
    return () => window.clearTimeout(doneTimer);
  }, [pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || anchor.hasAttribute('download')) {
        return;
      }
      if (anchor.target && anchor.target !== '_self') return;

      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin === window.location.origin && nextUrl.pathname === window.location.pathname && nextUrl.search === window.location.search) {
          return;
        }
      } catch {
        return;
      }

      if (timerRef.current) window.clearTimeout(timerRef.current);
      setPhase('active');
      timerRef.current = window.setTimeout(() => setPhase('idle'), 9000);
    };

    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (phase === 'idle') return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 2.5,
        zIndex: 9999,
        pointerEvents: 'none',
        background: `linear-gradient(90deg, ${color}, #e86f3a)`,
        transformOrigin: '0 50%',
        transform: phase === 'done' ? 'scaleX(1)' : 'scaleX(0.76)',
        opacity: phase === 'done' ? 0 : 1,
        transition:
          phase === 'done'
            ? 'transform 160ms ease-out, opacity 200ms ease-out'
            : 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    />
  );
}
