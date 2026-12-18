"use client";

import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatedThemeToggler } from "./animated-theme-toggler";

/** Penyedia tema next-themes: kelas "dark" di <html>, tersimpan per perangkat. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}

/** Tombol tema dashboard (Magic UI AnimatedThemeToggler + next-themes). */
export function DashboardThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <span className={className ?? "theme-toggler"} aria-hidden="true" />;
  return (
    <AnimatedThemeToggler
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      onThemeChange={setTheme}
      className={className}
    />
  );
}
