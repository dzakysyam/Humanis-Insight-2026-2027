'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  KeyRound,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { ROLE_LABELS, SSO_PROVIDER_LABELS, type PublicAccount } from '@humanis/backend';
import { notifyPhotoChanged } from '@/components/account/profile-menu';

type SettingsTab = 'profil' | 'kontak' | 'keamanan' | 'notifikasi';

type NotificationPrefs = {
  reportReminder: boolean;
  feedbackAlerts: boolean;
  weeklySummary: boolean;
};

const DEFAULT_PREFS: NotificationPrefs = {
  reportReminder: true,
  feedbackAlerts: true,
  weeklySummary: false,
};

const PREFS_KEY = 'humanis.account.notifPrefs.v1';

async function compressAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas gambar tidak tersedia');
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    256,
    256,
  );
  bitmap.close?.();
  const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.86));
  if (webp && webp.type === 'image/webp') return webp;
  const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  if (!jpeg) throw new Error('Gagal memproses gambar');
  return jpeg;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] ?? '')
      .join('')
      .toUpperCase() || 'TN'
  );
}

export function AccountSettingsForm({ initialProfile }: { initialProfile: PublicAccount }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<SettingsTab | null>(null);
  const [stackDir, setStackDir] = useState<'push' | 'pop'>('push');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!activeTab) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStackDir('pop');
        setActiveTab(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab]);

  const [savedProfile, setSavedProfile] = useState<PublicAccount>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [identifier, setIdentifier] = useState(initialProfile.identifier);
  const [positionTitle, setPositionTitle] = useState(initialProfile.positionTitle);
  const [email, setEmail] = useState(initialProfile.email);
  const [phone, setPhone] = useState(initialProfile.phone);

  const [photoVersion, setPhotoVersion] = useState<number | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);

  const isStudent = savedProfile.roles.includes('SISWA');
  const idLabel = savedProfile.identifierKind === 'NISN' ? 'NISN' : 'NIP / ID Pegawai';

  const hasUnsavedChanges =
    displayName !== savedProfile.displayName ||
    identifier !== savedProfile.identifier ||
    positionTitle !== savedProfile.positionTitle ||
    email !== savedProfile.email ||
    phone !== savedProfile.phone;

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/profil', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { photoVersion?: number | null } | null) => {
        if (!cancelled && data && typeof data.photoVersion === 'number') {
          setPhotoVersion(data.photoVersion);
        }
      })
      .catch(() => {});

    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
        setPrefs({ ...DEFAULT_PREFS, ...parsed });
      }
    } catch {
      /* abaikan bila localStorage tidak tersedia */
    }

    const onPhotoChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<{ photoVersion?: number | null }>).detail;
      if (detail && 'photoVersion' in detail) {
        setPhotoVersion(detail.photoVersion ?? null);
      }
    };
    window.addEventListener('humanis:photo-changed', onPhotoChanged);

    return () => {
      cancelled = true;
      window.removeEventListener('humanis:photo-changed', onPhotoChanged);
    };
  }, []);

  // Pencarian cepat otomatis lompat ke tab yang relevan
  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (/sandi|password|keamanan|sso|role|peran/.test(q)) {
      setActiveTab('keamanan');
    } else if (/email|telepon|whatsapp|hp|kontak|nomor/.test(q)) {
      setActiveTab('kontak');
    } else if (/notif|pengingat|umpan balik|ringkasan/.test(q)) {
      setActiveTab('notifikasi');
    } else if (/nama|nip|nisn|foto|avatar|jabatan|profil/.test(q)) {
      setActiveTab('profil');
    }
  }, [searchQuery]);

  function resetForm() {
    setDisplayName(savedProfile.displayName);
    setIdentifier(savedProfile.identifier);
    setPositionTitle(savedProfile.positionTitle);
    setEmail(savedProfile.email);
    setPhone(savedProfile.phone);
    setFeedback({ tone: 'ok', message: 'Perubahan dibatalkan dan dikembalikan ke data tersimpan.' });
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasUnsavedChanges) {
      setFeedback({
        tone: 'ok',
        message: 'Semua data profil dan kontak Anda sudah tersimpan.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/account/me', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          displayName,
          identifier,
          positionTitle,
          email,
          phone,
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        data?: { profile?: PublicAccount };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data?.profile) {
        setFeedback({
          tone: 'error',
          message: body?.error?.message ?? 'Gagal menyimpan pengaturan akun.',
        });
        return;
      }

      const next = body.data.profile;
      setSavedProfile(next);
      setDisplayName(next.displayName);
      setIdentifier(next.identifier);
      setPositionTitle(next.positionTitle);
      setEmail(next.email);
      setPhone(next.phone);
      setFeedback({
        tone: 'ok',
        message: 'Pengaturan akun berhasil disimpan. Sesi dan header telah diperbarui.',
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({ tone: 'error', message: 'Pilih berkas gambar (PNG, JPG, atau WebP).' });
      return;
    }
    setPhotoBusy(true);
    setFeedback(null);
    try {
      const blob = await compressAvatar(file);
      const res = await fetch('/api/v1/profil/foto', {
        method: 'PUT',
        headers: { 'content-type': blob.type },
        body: blob,
        credentials: 'same-origin',
      });
      const data = (await res.json().catch(() => null)) as { photoVersion?: number; error?: string } | null;
      if (!res.ok || !data?.photoVersion) {
        throw new Error(data?.error ?? 'Foto profil gagal disimpan.');
      }
      setPhotoVersion(data.photoVersion);
      notifyPhotoChanged(data.photoVersion);
      setFeedback({
        tone: 'ok',
        message: 'Foto profil diperbarui dan otomatis tersinkronisasi ke header, beranda, serta website bidang.',
      });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Gagal mengunggah foto profil.',
      });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handlePhotoDelete() {
    setPhotoBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/profil/foto', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        throw new Error('Gagal menghapus foto profil.');
      }
      setPhotoVersion(null);
      notifyPhotoChanged(null);
      setFeedback({ tone: 'ok', message: 'Foto profil dihapus dan langsung disinkronkan ke seluruh portal.' });
    } catch (error) {
      setFeedback({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Gagal menghapus foto profil.',
      });
    } finally {
      setPhotoBusy(false);
    }
  }

  async function handleChangePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    if (newPassword.length < 8) {
      setFeedback({ tone: 'error', message: 'Kata sandi baru minimal 8 karakter.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ tone: 'error', message: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    setPasswordBusy(true);
    try {
      const res = await fetch('/api/v1/account/password', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        setFeedback({
          tone: 'error',
          message: body?.error?.message ?? 'Kata sandi saat ini tidak sesuai atau gagal diperbarui.',
        });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ tone: 'ok', message: 'Kata sandi berhasil diperbarui untuk seluruh layanan SSO.' });
    } finally {
      setPasswordBusy(false);
    }
  }

  function togglePref(key: keyof NotificationPrefs) {
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        /* abaikan */
      }
      return next;
    });
    setFeedback({ tone: 'ok', message: 'Preferensi notifikasi disimpan.' });
  }

  const tabs: {
    id: SettingsTab;
    group: string;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    {
      id: 'profil',
      group: 'Identitas Pribadi',
      label: 'Profil & Foto',
      subtitle: 'Nama lengkap, NIP/NISN, jabatan, dan foto profil yang tersinkron ke seluruh website',
      icon: <User className="h-4 w-4" />,
    },
    {
      id: 'kontak',
      group: 'Identitas Pribadi',
      label: 'Informasi Kontak',
      subtitle: 'Email resmi sekolah dan nomor telepon / WhatsApp pribadi',
      icon: <Mail className="h-4 w-4" />,
    },
    {
      id: 'keamanan',
      group: 'Keamanan & Akses',
      label: 'Keamanan & SSO',
      subtitle: 'Ubah kata sandi akun, tinjau peran aktif, dan status sesi tunggal OIDC',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: `${savedProfile.roles.length} peran`,
    },
    {
      id: 'notifikasi',
      group: 'Preferensi',
      label: 'Notifikasi & Pengingat',
      subtitle: 'Atur pengingat laporan bidang, umpan balik, dan ringkasan berkala',
      icon: <Bell className="h-4 w-4" />,
    },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleTabs = normalizedQuery
    ? tabs.filter(
        (t) =>
          t.label.toLowerCase().includes(normalizedQuery) ||
          t.subtitle.toLowerCase().includes(normalizedQuery) ||
          t.group.toLowerCase().includes(normalizedQuery),
      )
    : tabs;

  const activeMeta = activeTab ? tabs.find((t) => t.id === activeTab) ?? null : null;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      {/* Header Pengaturan + Pencarian */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-[28px]">Pengaturan</h1>
          <p className="mt-1 text-sm text-muted">
            {activeMeta
              ? activeMeta.subtitle
              : 'Pilih kategori pengaturan di bawah untuk masuk lebih dalam, lalu kembali kapan saja.'}
          </p>
        </div>

        {!activeTab ? (
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari pengaturan..."
              aria-label="Cari pengaturan"
              className="w-full rounded-full border border-line bg-surface py-2 pr-4 pl-10 text-sm text-ink placeholder:text-muted/80 focus:border-navy/40 focus:outline-none"
            />
          </div>
        ) : null}
      </header>

      {/* Stack Navigation Bar (Muncul saat masuk ke detail) */}
      {activeMeta ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setStackDir('pop');
              setActiveTab(null);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-navy/30 bg-surface px-3.5 py-2 text-xs font-bold text-navy transition hover:border-navy hover:bg-navy hover:text-cream"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali</span>
          </button>
          <div className="flex items-center gap-2 text-xs font-semibold text-muted">
            <button
              type="button"
              onClick={() => {
                setStackDir('pop');
                setActiveTab(null);
              }}
              className="hover:text-navy hover:underline"
            >
              Pengaturan
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-navy">{activeMeta.label}</span>
          </div>
        </div>
      ) : null}

      {/* Status Umpan Balik */}
      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tone === 'error'
              ? 'border-orange/40 bg-orange/10 text-navy'
              : 'border-green/60 bg-green/25 text-navy'
          }`}
        >
          <Check className="h-4 w-4 shrink-0 text-navy" aria-hidden="true" />
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {/* Layar Akar Stack Navigation (Daftar Kategori) */}
      {!activeTab ? (
        <div
          key="__root__"
          className="space-y-5 transition-all duration-200"
          style={{ animation: stackDir === 'pop' ? 'fadeIn 200ms ease' : undefined }}
        >
          {['Identitas Pribadi', 'Keamanan & Akses', 'Preferensi'].map((groupName) => {
            const groupItems = visibleTabs.filter((t) => t.group === groupName);
            if (groupItems.length === 0) return null;
            return (
              <section key={groupName} className="space-y-2">
                <h2 className="px-1 text-[11px] font-bold tracking-wider text-muted uppercase">
                  {groupName}
                </h2>
                <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
                  {groupItems.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setStackDir('push');
                        setActiveTab(tab.id);
                        setFeedback(null);
                      }}
                      className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-cream/60"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy/8 text-navy">
                          {tab.icon}
                        </span>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-navy">{tab.label}</span>
                          <span className="mt-0.5 block text-xs text-muted">{tab.subtitle}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        {tab.badge ? (
                          <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-bold text-navy">
                            {tab.badge}
                          </span>
                        ) : null}
                        <ChevronRight
                          className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      {/* Kontainer Utama Kartu Pengaturan (Layar Detail) */}
      {activeTab ? (
      <div className="rounded-2xl border border-line bg-surface shadow-xs">
        {(activeTab === 'profil' || activeTab === 'kontak') && (
          <form onSubmit={handleSaveProfile}>
            {/* Sub-header bagian + tombol simpan */}
            <div className="flex flex-col gap-3 border-b border-line px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div>
                <h2 className="text-base font-bold text-navy">
                  {activeTab === 'profil' ? 'Profil Anda' : 'Informasi Kontak'}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {activeTab === 'profil'
                    ? 'Perbarui identitas tampilan dan foto profil yang muncul di seluruh portal sekolah.'
                    : 'Gunakan email dan nomor WhatsApp aktif untuk pengingat laporan dan verifikasi akun.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={resetForm}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-navy/30 bg-surface px-3.5 py-2 text-xs font-semibold text-navy transition hover:border-navy hover:bg-navy hover:text-cream disabled:opacity-70"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Atur Ulang</span>
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-cream shadow-xs transition hover:bg-[#0c264d] hover:shadow-sm disabled:opacity-75"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{busy ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </div>

            {activeTab === 'profil' ? (
              <div className="divide-y divide-line px-5 sm:px-7">
                {/* Baris: Foto Profil */}
                <div className="grid gap-4 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <p className="text-sm font-semibold text-navy">Foto Profil</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Tampil di sidebar, kartu struktur sekolah, dan portal bidang.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 md:col-span-8">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line bg-navy text-base font-bold text-cream">
                      {photoVersion ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={`/api/v1/profil/foto?v=${photoVersion}`}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(displayName)
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-cream transition hover:bg-navy/90 disabled:opacity-60"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{photoBusy ? 'Mengunggah...' : 'Ubah Foto'}</span>
                      </button>
                      {photoVersion ? (
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={handlePhotoDelete}
                          className="inline-flex items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-semibold text-destructive transition hover:bg-destructive/15 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Baris: Nama Lengkap */}
                <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label htmlFor="acc-name" className="text-sm font-semibold text-navy">
                      Nama Lengkap
                    </label>
                    <p className="mt-0.5 text-xs text-muted">Nama resmi yang tampil di laporan.</p>
                  </div>
                  <div className="md:col-span-8">
                    <input
                      id="acc-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full max-w-lg rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm font-medium text-navy focus:border-navy/45 focus:bg-surface focus:outline-none"
                    />
                  </div>
                </div>

                {/* Baris: NIP / NISN dengan prefix compound */}
                <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label htmlFor="acc-id" className="text-sm font-semibold text-navy">
                      {idLabel}
                    </label>
                    <p className="mt-0.5 text-xs text-muted">Identitas utama untuk masuk gerbang SSO.</p>
                  </div>
                  <div className="md:col-span-8">
                    <div className="flex w-full max-w-lg overflow-hidden rounded-xl border border-line bg-cream/60 focus-within:border-navy/45 focus-within:bg-surface">
                      <span className="inline-flex shrink-0 items-center border-r border-line bg-cream px-3.5 text-xs font-semibold text-muted">
                        sso.smktiaranusa/
                      </span>
                      <input
                        id="acc-id"
                        type="text"
                        required
                        minLength={4}
                        maxLength={32}
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="tabular min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm font-medium text-ink focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Baris: Jabatan / Unit Kerja */}
                <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label htmlFor="acc-position" className="text-sm font-semibold text-navy">
                      {isStudent ? 'Status Belajar' : 'Jabatan / Unit Kerja'}
                    </label>
                    <p className="mt-0.5 text-xs text-muted">
                      Keterangan unit yang menyertai identitas akun Anda.
                    </p>
                  </div>
                  <div className="md:col-span-8">
                    <input
                      id="acc-position"
                      type="text"
                      maxLength={80}
                      value={positionTitle}
                      onChange={(e) => setPositionTitle(e.target.value)}
                      placeholder={isStudent ? 'Contoh: Siswa Aktif' : 'Contoh: Koordinator BK'}
                      className="w-full max-w-lg rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-navy/45 focus:bg-surface focus:outline-none"
                    />
                  </div>
                </div>

                {isStudent && savedProfile.className ? (
                  <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                    <div className="md:col-span-4">
                      <p className="text-sm font-semibold text-navy">Kelas Terdaftar</p>
                      <p className="mt-0.5 text-xs text-muted">Ditetapkan oleh Admin Sekolah.</p>
                    </div>
                    <div className="md:col-span-8">
                      <span className="inline-flex rounded-xl border border-line bg-cream px-3.5 py-2 text-sm font-semibold text-navy">
                        {savedProfile.className}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="divide-y divide-line px-5 sm:px-7">
                {/* Baris: Email Kontak */}
                <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label htmlFor="acc-email" className="text-sm font-semibold text-navy">
                      Email Kontak
                    </label>
                    <p className="mt-0.5 text-xs text-muted">
                      Digunakan untuk pemulihan kata sandi dan ringkasan laporan.
                    </p>
                  </div>
                  <div className="md:col-span-8">
                    <input
                      id="acc-email"
                      type="email"
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@smktiaranusa.sch.id"
                      className="w-full max-w-lg rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-navy/45 focus:bg-surface focus:outline-none"
                    />
                  </div>
                </div>

                {/* Baris: Nomor WhatsApp / Telepon */}
                <div className="grid gap-3 py-6 md:grid-cols-12 md:items-center">
                  <div className="md:col-span-4">
                    <label htmlFor="acc-phone" className="text-sm font-semibold text-navy">
                      Nomor Telepon / WhatsApp
                    </label>
                    <p className="mt-0.5 text-xs text-muted">
                      Kontak cepat untuk koordinasi antar bidang sekolah.
                    </p>
                  </div>
                  <div className="md:col-span-8">
                    <div className="flex w-full max-w-lg overflow-hidden rounded-xl border border-line bg-cream/60 focus-within:border-navy/45 focus-within:bg-surface">
                      <span className="inline-flex shrink-0 items-center border-r border-line bg-cream px-3.5 text-xs font-semibold text-navy">
                        ID +62
                      </span>
                      <input
                        id="acc-phone"
                        type="text"
                        maxLength={40}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="08xx-xxxx-xxxx"
                        className="tabular min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-ink focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </form>
        )}

        {activeTab === 'keamanan' && (
          <div>
            <div className="border-b border-line px-5 py-5 sm:px-7">
              <h2 className="text-base font-bold text-navy">Keamanan &amp; Otorisasi SSO</h2>
              <p className="mt-0.5 text-xs text-muted">
                Satu kata sandi berlaku untuk Humanis Insight, SENTRA, Tracer Study, E-Point, PRESTA, dan RIASEC.
              </p>
            </div>

            <div className="divide-y divide-line px-5 sm:px-7">
              {/* Baris: Role & Status SSO */}
              <div className="grid gap-4 py-6 md:grid-cols-12 md:items-start">
                <div className="md:col-span-4">
                  <p className="text-sm font-semibold text-navy">Peran &amp; Status SSO</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Hak akses ditetapkan oleh Admin Sekolah / Kepala Sekolah.
                  </p>
                </div>
                <div className="space-y-3 md:col-span-8">
                  <div className="flex flex-wrap items-center gap-2">
                    {savedProfile.roles.map((role) => (
                      <span
                        key={role}
                        className="inline-flex items-center rounded-full border border-navy/15 bg-blue/35 px-3 py-1 text-xs font-semibold text-navy"
                      >
                        {ROLE_LABELS[role]}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream px-3 py-1 font-medium text-ink">
                      {SSO_PROVIDER_LABELS[savedProfile.ssoProvider]}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green/35 px-3 py-1 font-semibold text-navy">
                      <span className="h-1.5 w-1.5 rounded-full bg-navy" />
                      {savedProfile.isActive ? 'Sesi Aktif' : 'Nonaktif'}
                    </span>
                    <span className="inline-flex items-center rounded-full border border-line bg-surface px-3 py-1 font-medium text-muted">
                      Identitas: {savedProfile.identifierKind}
                    </span>
                  </div>
                </div>
              </div>

              {/* Baris: Ganti Kata Sandi Inline */}
              <form onSubmit={handleChangePassword} className="grid gap-4 py-6 md:grid-cols-12 md:items-start">
                <div className="md:col-span-4">
                  <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy">
                    <KeyRound className="h-4 w-4 text-orange" aria-hidden="true" />
                    <span>Perbarui Kata Sandi</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Disarankan segera mengganti kata sandi bawaan sekolah dengan kombinasi minimal 8 karakter.
                  </p>
                </div>
                <div className="max-w-lg space-y-3 md:col-span-8">
                  <div>
                    <label htmlFor="pw-current" className="block text-xs font-semibold text-muted">
                      Kata sandi saat ini
                    </label>
                    <input
                      id="pw-current"
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      className="mt-1 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-navy/45 focus:bg-surface focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="pw-new" className="block text-xs font-semibold text-muted">
                        Kata sandi baru
                      </label>
                      <input
                        id="pw-new"
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        autoComplete="new-password"
                        className="mt-1 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-navy/45 focus:bg-surface focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="pw-confirm" className="block text-xs font-semibold text-muted">
                        Konfirmasi kata sandi baru
                      </label>
                      <input
                        id="pw-confirm"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        className="mt-1 w-full rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-sm text-ink focus:border-navy/45 focus:bg-surface focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="pt-1">
                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-cream transition hover:bg-navy/90 disabled:opacity-60"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{passwordBusy ? 'Memperbarui...' : 'Simpan Kata Sandi Baru'}</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeTab === 'notifikasi' && (
          <div>
            <div className="border-b border-line px-5 py-5 sm:px-7">
              <h2 className="text-base font-bold text-navy">Preferensi Notifikasi</h2>
              <p className="mt-0.5 text-xs text-muted">
                Atur jenis pemberitahuan yang ingin Anda terima di lonceng notifikasi portal.
              </p>
            </div>

            <div className="divide-y divide-line px-5 sm:px-7">
              {[
                {
                  key: 'reportReminder' as const,
                  title: 'Pengingat Laporan Bidang',
                  desc: 'Tampilkan pengingat ketika ada laporan bulanan KPI, SENTRA, PRESTA, atau Tracer Study menunggu tindakan.',
                },
                {
                  key: 'feedbackAlerts' as const,
                  title: 'Notifikasi Umpan Balik Lintas Bidang',
                  desc: 'Beritahu segera saat Kepala Sekolah atau PIC bidang mengirim catatan tindak lanjut.',
                },
                {
                  key: 'weeklySummary' as const,
                  title: 'Ringkasan Berkala',
                  desc: 'Kumpulkan rekap kepatuhan pelaporan seluruh bidang pada setiap akhir pekan.',
                },
              ].map((item) => {
                const checked = prefs[item.key];
                return (
                  <div key={item.key} className="flex items-center justify-between gap-4 py-5">
                    <div>
                      <p className="text-sm font-semibold text-navy">{item.title}</p>
                      <p className="mt-0.5 text-xs text-muted">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() => togglePref(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        checked ? 'bg-navy' : 'bg-line'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-surface shadow-xs transition-transform ${
                          checked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      ) : null}
    </div>
  );
}
