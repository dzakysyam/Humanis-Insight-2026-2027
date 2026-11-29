'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ROLE_LABELS, SSO_PROVIDER_LABELS, type PublicAccount } from '@humanis/backend';

export function AccountSettingsForm({ initialProfile }: { initialProfile: PublicAccount }) {
  const router = useRouter();
  const [savedProfile, setSavedProfile] = useState<PublicAccount>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [identifier, setIdentifier] = useState(initialProfile.identifier);
  const [positionTitle, setPositionTitle] = useState(initialProfile.positionTitle);
  const [email, setEmail] = useState(initialProfile.email);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);

  const isStudent = savedProfile.roles.includes('SISWA');
  const idLabel = savedProfile.identifierKind === 'NISN' ? 'NISN' : 'NIP / ID Pegawai';

  function resetForm() {
    setDisplayName(savedProfile.displayName);
    setIdentifier(savedProfile.identifier);
    setPositionTitle(savedProfile.positionTitle);
    setEmail(savedProfile.email);
    setPhone(savedProfile.phone);
    setFeedback({ tone: 'ok', message: 'Form dikembalikan ke data akun tersimpan.' });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-navy">
              PENGATURAN AKUN PRIBADI
            </span>
            {savedProfile.isDemo ? (
              <span className="rounded-full border border-line bg-yellow px-2 py-0.5 text-[11px] font-medium text-ink">
                Mode Demo
              </span>
            ) : null}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-navy sm:text-[28px]">
            Pengaturan Akun
          </h1>
          <p className="mt-1 text-sm text-muted">
            Kelola nama tampilan, {idLabel}, kontak pribadi, dan informasi identitas SSO Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={resetForm}
            className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-cream disabled:opacity-60"
          >
            Atur Ulang
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
          >
            {busy ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.tone === 'error'
              ? 'border-orange bg-surface text-orange'
              : 'border-line bg-green/40 text-ink'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {/* Kartu 1: Identitas Pengguna */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
            <span className="h-2 w-2 rounded-full bg-navy" />
            Identitas Pengguna
          </h2>
          <span className="text-xs text-muted">Hanya memengaruhi akun Anda sendiri</span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="acc-name" className="block text-xs font-medium text-muted">
              Nama Lengkap
            </label>
            <input
              id="acc-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm font-medium text-navy"
            />
          </div>

          <div>
            <label htmlFor="acc-id" className="block text-xs font-medium text-muted">
              {idLabel}
            </label>
            <input
              id="acc-id"
              type="text"
              required
              minLength={4}
              maxLength={32}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="acc-position" className="block text-xs font-medium text-muted">
              {isStudent ? 'Keterangan / Status Belajar' : 'Jabatan / Unit Kerja'}
            </label>
            <input
              id="acc-position"
              type="text"
              maxLength={80}
              value={positionTitle}
              onChange={(e) => setPositionTitle(e.target.value)}
              placeholder={isStudent ? 'Contoh: Siswa Aktif' : 'Contoh: Koordinator BK'}
              className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
            />
          </div>

          {isStudent && savedProfile.className ? (
            <div>
              <p className="block text-xs font-medium text-muted">Kelas (Ditetapkan Sekolah)</p>
              <p className="mt-1 rounded-lg border border-line bg-cream/60 px-3 py-2 text-sm text-muted">
                {savedProfile.className}
              </p>
            </div>
          ) : (
            <div>
              <p className="block text-xs font-medium text-muted">Jenis Identitas Login</p>
              <p className="mt-1 rounded-lg border border-line bg-cream/60 px-3 py-2 text-sm text-muted">
                {savedProfile.identifierKind}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Kartu 2: Kontak & Informasi SSO */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <h2 className="inline-flex items-center gap-2 text-sm font-bold text-navy">
            <span className="h-2 w-2 rounded-full bg-navy" />
            Kontak &amp; Informasi Akses SSO
          </h2>
          <span className="text-xs text-muted">Role dan otorisasi dikelola oleh Admin/Kepsek</span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="acc-email" className="block text-xs font-medium text-muted">
              Email Kontak
            </label>
            <input
              id="acc-email"
              type="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@sekolah.sch.id"
              className="mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="acc-phone" className="block text-xs font-medium text-muted">
              Nomor Telepon / WhatsApp
            </label>
            <input
              id="acc-phone"
              type="text"
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Contoh: 08xx-xxxx-xxxx"
              className="tabular mt-1 w-full rounded-lg border border-line bg-cream px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <p className="block text-xs font-medium text-muted">Role Aktif</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {savedProfile.roles.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center rounded-full bg-blue/40 px-3 py-1 text-xs font-semibold text-navy"
                >
                  {ROLE_LABELS[role]}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="block text-xs font-medium text-muted">Provider &amp; Status SSO</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-line bg-cream px-3 py-1 text-xs font-medium text-ink">
                {SSO_PROVIDER_LABELS[savedProfile.ssoProvider]}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green/70 px-2.5 py-1 text-xs font-semibold text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-navy" />
                {savedProfile.isActive ? 'Aktif' : 'Nonaktif'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </form>
  );
}
