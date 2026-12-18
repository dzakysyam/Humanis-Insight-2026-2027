"use client";

import { useCallback, useRef } from "react";
import { flushSync } from "react-dom";

/**
 * Tombol tema terang/gelap beranimasi (pola Magic UI AnimatedThemeToggler).
 * Memakai View Transition API: lingkaran membesar dari tombol ke seluruh layar.
 * Browser tanpa dukungan atau pengguna "kurangi gerak" langsung berganti tanpa animasi.
 */
export function AnimatedThemeToggler({
  theme,
  onThemeChange,
  className,
  duration = 450,
}: {
  theme: "light" | "dark";
  onThemeChange: (next: "light" | "dark") => void;
  className?: string;
  duration?: number;
}) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const isDark = theme === "dark";

  const toggle = useCallback(() => {
    const next = isDark ? "light" : "dark";
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || reduce || !buttonRef.current) {
      onThemeChange(next);
      return;
    }
    const transition = doc.startViewTransition(() => {
      flushSync(() => onThemeChange(next));
    });
    const { top, left, width, height } = buttonRef.current.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      );
    });
  }, [isDark, onThemeChange, duration]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      className={className ?? "theme-toggler"}
      aria-label={isDark ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
      title={isDark ? "Mode terang" : "Mode gelap"}
    >
      {isDark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}
