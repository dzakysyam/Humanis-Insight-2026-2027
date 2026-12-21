'use client';

import { usePathname } from 'next/navigation';
import {
  Building2,
  ClipboardCheck,
  GraduationCap,
  Home,
  LayoutGrid,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { FloatingDockNav } from '@/components/ui/floating-dock-navigation';
import type { NavItem } from '@/lib/navigation';

function compactMobileLabel(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('humanis insight')) return 'Beranda';
  if (lower.includes('sso')) return 'Portal SSO';
  if (lower.includes('tata usaha')) return 'Tata Usaha';
  if (lower.includes('tracer')) return 'Tracer';
  if (lower.includes('presta')) return 'Presta';
  return label.replace(/^Dashboard\s+/i, '');
}

function dockIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('humanis') || lower.includes('beranda')) return <Home size={20} />;
  if (lower.includes('sso') || lower.includes('modul')) return <LayoutGrid size={20} />;
  if (lower.includes('tata usaha') || lower.includes('sentra')) return <Building2 size={20} />;
  if (lower.includes('tracer') || lower.includes('alumni')) return <GraduationCap size={20} />;
  if (lower.includes('presta') || lower.includes('presensi')) return <ClipboardCheck size={20} />;
  if (lower.includes('role') || lower.includes('akses') || lower.includes('admin')) return <ShieldCheck size={20} />;
  if (lower.includes('pengaturan') || lower.includes('sistem')) return <Settings size={20} />;
  if (lower.includes('akun') || lower.includes('profil')) return <User size={20} />;
  if (lower.includes('riasec') || lower.includes('siswa')) return <Users size={20} />;
  return <LayoutGrid size={20} />;
}

/**
 * Floating dock ponsel (konsisten lintas 6 website SMK Tiara Nusa One).
 */
export function MobileTabBar({ items }: { items: readonly NavItem[] }) {
  const pathname = usePathname();
  const visible = items.slice(0, 5);

  if (visible.length === 0) {
    return null;
  }

  return (
    <FloatingDockNav
      items={visible.map((item) => {
        const isExactOnly = item.href === '/dashboard' || item.href === '/modul';
        const active = isExactOnly
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return {
          href: item.href,
          label: compactMobileLabel(item.label),
          icon: dockIcon(item.label),
          active,
        };
      })}
    />
  );
}
