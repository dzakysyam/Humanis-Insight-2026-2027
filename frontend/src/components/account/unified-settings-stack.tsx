'use client';

import { useState, type ComponentProps } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  KeyRound,
  Layers,
  ShieldCheck,
  Sliders,
  UserCog,
  Users,
} from 'lucide-react';
import { RbacManager } from '../admin/rbac-manager';
import { PageHeader } from '../ui/page-header';
import { AccountSettingsForm } from './account-settings-form';
import { HumanisSectionView } from '../humanis/humanis-section-view';

type AccountProfile = ComponentProps<typeof AccountSettingsForm>['initialProfile'];
type HumanisOverviewPayload = ComponentProps<typeof HumanisSectionView>['initialData'];
type RbacAccounts = ComponentProps<typeof RbacManager>['initialAccounts'];

type StackNode =
  | { id: 'root'; label: 'Pengaturan' }
  | { id: 'akun-menu'; label: 'Pengaturan Akun' }
  | { id: 'akun-form'; label: 'Profil & Keamanan Akun' }
  | { id: 'sistem-menu'; label: 'Pengaturan Sistem' }
  | { id: 'sistem-konfigurasi'; label: 'Identitas Sekolah, Periode & SSO' }
  | { id: 'sistem-user'; label: 'Kelola User & Hak Akses' }
  | { id: 'sistem-bidang'; label: 'Kelola Master Bidang' }
  | { id: 'sistem-kpi'; label: 'Kelola Master Data (KPI)' };

export function UnifiedSettingsStack({
  initialProfile,
  canManageSystem,
  canResetPassword = true,
  initialOverview,
  initialAccounts,
  currentUserId,
  initialScreen,
}: {
  initialProfile: AccountProfile;
  canManageSystem: boolean;
  canResetPassword?: boolean;
  initialOverview: HumanisOverviewPayload | null;
  initialAccounts: RbacAccounts | null;
  currentUserId: string;
  initialScreen?: 'sistem' | 'akun';
}) {
  const [stack, setStack] = useState<StackNode[]>(() => {
    if (initialScreen === 'sistem' && canManageSystem && initialOverview) {
      return [
        { id: 'root', label: 'Pengaturan' },
        { id: 'sistem-menu', label: 'Pengaturan Sistem' },
        { id: 'sistem-konfigurasi', label: 'Identitas Sekolah, Periode & SSO' },
      ];
    }
    if (initialScreen === 'akun') {
      return [
        { id: 'root', label: 'Pengaturan' },
        { id: 'akun-menu', label: 'Pengaturan Akun' },
        { id: 'akun-form', label: 'Profil & Keamanan Akun' },
      ];
    }
    return [{ id: 'root', label: 'Pengaturan' }];
  });

  const current = stack[stack.length - 1]!;
  const push = (node: StackNode) => setStack((prev) => [...prev, node]);
  const pop = () => setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  const jumpTo = (index: number) => setStack((prev) => prev.slice(0, index + 1));

  return (
    <div className="space-y-5">
      {/* Stack Navigation Breadcrumb Bar */}
      {stack.length > 1 ? (
        <nav
          aria-label="Navigasi tumpukan pengaturan"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5"
        >
          <button
            type="button"
            onClick={pop}
            className="inline-flex min-h-9 cursor-pointer select-none items-center gap-1.5 rounded-lg border border-line bg-cream px-3 text-xs font-semibold text-navy transition-colors hover:bg-lavender/40"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <ol className="flex flex-wrap items-center gap-1 text-xs text-muted">
            {stack.map((item, idx) => {
              const isLast = idx === stack.length - 1;
              return (
                <li key={`${item.id}-${idx}`} className="inline-flex items-center gap-1">
                  {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /> : null}
                  {isLast ? (
                    <span className="font-semibold text-navy">{item.label}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => jumpTo(idx)}
                      className="cursor-pointer select-none rounded px-1 py-0.5 hover:bg-cream hover:text-navy"
                    >
                      {item.label}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      ) : null}

      {/* LEVEL 0: ROOT PENGATURAN */}
      {current.id === 'root' ? (
        <div className="space-y-6">
          <header>
            <span className="inline-block rounded-full bg-lavender/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-navy uppercase">
              Pusat Pengaturan
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
              Pengaturan
            </h1>
            <p className="mt-1 text-sm text-muted">
              Pilih kategori di bawah untuk membuka pengaturan akun maupun konfigurasi sistem secara bertingkat.
            </p>
          </header>

          <div className="grid gap-3">
            <button
              type="button"
              onClick={() => push({ id: 'akun-menu', label: 'Pengaturan Akun' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition-all hover:border-navy/35 hover:shadow-sm"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <UserCog className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-base font-bold text-navy">Pengaturan Akun</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Profil pribadi, nama tampilan, NIP/NISN, kontak, dan keamanan kata sandi SSO.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy" />
            </button>

            {canManageSystem && initialOverview ? (
              <button
                type="button"
                onClick={() => push({ id: 'sistem-menu', label: 'Pengaturan Sistem' })}
                className="group flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition-all hover:border-navy/35 hover:shadow-sm"
              >
                <div className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-bold text-navy">Pengaturan Sistem</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Identitas sekolah, periode pelaporan aktif, status ekosistem SSO, user &amp; akses, master bidang, dan KPI.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* LEVEL 1: SUB-MENU PENGATURAN AKUN */}
      {current.id === 'akun-menu' ? (
        <div className="space-y-4">
          <header>
            <h1 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">Pengaturan Akun</h1>
            <p className="mt-1 text-sm text-muted">
              Kelola informasi profil, keamanan akun, dan sesi SSO Anda.
            </p>
          </header>

          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            <button
              type="button"
              onClick={() => push({ id: 'akun-form', label: 'Profil & Keamanan Akun' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Profil, Identitas &amp; Ubah Sandi</p>
                  <p className="text-xs text-muted">
                    Atur nama tampilan ({initialProfile.displayName}), email, nomor telepon, dan kata sandi.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>

            <Link
              href="/modul"
              className="group flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Portal SSO &amp; Layanan Terhubung</p>
                  <p className="text-xs text-muted">
                    Lihat seluruh aplikasi sekolah yang terhubung dengan akun SSO Anda.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      ) : null}

      {/* LEVEL 2: FORM PENGATURAN AKUN */}
      {current.id === 'akun-form' ? <AccountSettingsForm initialProfile={initialProfile} /> : null}

      {/* LEVEL 1: SUB-MENU PENGATURAN SISTEM */}
      {current.id === 'sistem-menu' && canManageSystem && initialOverview ? (
        <div className="space-y-4">
          <header>
            <h1 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">Pengaturan Sistem</h1>
            <p className="mt-1 text-sm text-muted">
              Pilih modul konfigurasi sistem sekolah untuk membuka pengaturannya langsung di sini.
            </p>
          </header>

          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            <button
              type="button"
              onClick={() => push({ id: 'sistem-konfigurasi', label: 'Identitas Sekolah, Periode & SSO' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Identitas Sekolah, Periode Aktif &amp; Ekosistem SSO</p>
                  <p className="text-xs text-muted">
                    Ubah profil sekolah, moto, alamat, periode pelaporan, dan pantau integrasi SSO.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => push({ id: 'sistem-user', label: 'Kelola User & Hak Akses' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Kelola User &amp; Hak Akses</p>
                  <p className="text-xs text-muted">Atur akun SSO, role pengguna, dan matriks akses modul.</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => push({ id: 'sistem-bidang', label: 'Kelola Master Bidang' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Kelola Master Bidang</p>
                  <p className="text-xs text-muted">Kelola daftar bidang operasional dan penanggung jawabnya.</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => push({ id: 'sistem-kpi', label: 'Kelola Master Data (KPI)' })}
              className="group flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-cream"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/10 text-navy">
                  <Sliders className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-navy">Kelola Master Data (KPI)</p>
                  <p className="text-xs text-muted">Atur indikator kinerja utama, bobot, dan target sekolah.</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* LEVEL 2: SEMUA SUB-FITUR PENGATURAN SISTEM TERBUKA LANGSUNG DI DALAM STACK */}
      {current.id === 'sistem-konfigurasi' && canManageSystem && initialOverview ? (
        <HumanisSectionView mode="pengaturan-sistem" initialData={initialOverview} />
      ) : null}

      {current.id === 'sistem-user' && canManageSystem && initialAccounts ? (
        <div className="space-y-4">
          <PageHeader
            title="Kelola User & Akses"
            description="Kelola akun pengguna, pemetaan SSO internal, penugasan role, dan matriks akses modul."
          />
          <RbacManager
            initialAccounts={initialAccounts}
            currentUserId={currentUserId}
            canResetPassword={canResetPassword}
          />
        </div>
      ) : null}

      {current.id === 'sistem-bidang' && canManageSystem && initialOverview ? (
        <HumanisSectionView mode="master-bidang" initialData={initialOverview} />
      ) : null}

      {current.id === 'sistem-kpi' && canManageSystem && initialOverview ? (
        <HumanisSectionView mode="master-kpi" initialData={initialOverview} />
      ) : null}
    </div>
  );
}
