'use client';

import { useState } from 'react';
import {
  MODULE_ACCESS_MATRIX,
  MODULE_KEYS,
  MODULE_LABELS,
  ROLE_KEYS,
  ROLE_LABELS,
  SSO_PROVIDER_LABELS,
  type PublicAccount,
  type RoleKey,
} from '@humanis/backend';

function notifyStrukturChanged() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('humanis-profile-photo');
      ch.postMessage({ type: 'struktur-updated', at: Date.now() });
      ch.close();
    }
  } catch {
    // Abaikan jika BroadcastChannel tidak didukung browser.
  }
}

export function RbacManager({
  initialAccounts,
  currentUserId,
  canResetPassword = true,
}: {
  initialAccounts: readonly PublicAccount[];
  currentUserId: string;
  canResetPassword?: boolean;
}) {
  const [accounts, setAccounts] = useState<readonly PublicAccount[]>(initialAccounts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; message: string } | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [konfirmasiReset, setKonfirmasiReset] = useState<string | null>(null);
  const [sandiSementara, setSandiSementara] = useState<{ nama: string; sandi: string } | null>(null);

  // Impor Massal Excel/CSV (Direkomendasikan)
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    totalValid: number;
    totalErrors: number;
    preview: Array<{
      displayName: string;
      identifierKind: 'NIP' | 'NISN';
      identifier: string;
      role: RoleKey;
      className: string | null;
    }>;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  // Form Tambah User
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIdentifierKind, setNewIdentifierKind] = useState<'NIP' | 'NISN'>('NIP');
  const [newIdentifier, setNewIdentifier] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [newRole, setNewRole] = useState<RoleKey>('GURU');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);

  async function handleBulkImport(mode: 'preview' | 'commit') {
    if (!importFile) {
      setFeedback({ tone: 'error', message: 'Pilih file Excel (.xlsx) atau CSV terlebih dahulu.' });
      return;
    }
    setImportBusy(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      fd.append('mode', mode);
      const res = await fetch('/api/v1/admin/accounts/import', { method: 'POST', body: fd });
      const body = (await res.json().catch(() => null)) as {
        data?: {
          fileName?: string;
          totalValid?: number;
          totalErrors?: number;
          preview?: Array<{
            displayName: string;
            identifierKind: 'NIP' | 'NISN';
            identifier: string;
            role: RoleKey;
            className: string | null;
          }>;
          errors?: Array<{ row: number; message: string }>;
          createdCount?: number;
          skippedCount?: number;
          accounts?: PublicAccount[];
        };
        error?: { message?: string };
      } | null;

      if (!res.ok || !body?.data) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal memproses file impor.' });
        return;
      }

      if (mode === 'preview') {
        setImportPreview({
          fileName: body.data.fileName ?? importFile.name,
          totalValid: body.data.totalValid ?? 0,
          totalErrors: body.data.totalErrors ?? 0,
          preview: body.data.preview ?? [],
          errors: body.data.errors ?? [],
        });
        setFeedback({
          tone: (body.data.totalErrors ?? 0) > 0 ? 'error' : 'ok',
          message: `Pratinjau impor selesai: ${body.data.totalValid ?? 0} baris valid, ${body.data.totalErrors ?? 0} bermasalah.`,
        });
      } else {
        if (body.data.accounts && body.data.accounts.length > 0) {
          setAccounts((prev) => [...prev, ...body.data!.accounts!]);
          notifyStrukturChanged();
        }
        setImportPreview(null);
        setImportFile(null);
        setFeedback({
          tone: 'ok',
          message: `Impor massal selesai: ${body.data.createdCount ?? 0} akun baru dibuat, ${body.data.skippedCount ?? 0} dilewati.`,
        });
      }
    } finally {
      setImportBusy(false);
    }
  }

  async function handleCreateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/v1/admin/accounts', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          displayName: newName,
          identifierKind: newIdentifierKind,
          identifier: newIdentifier,
          roles: [newIdentifierKind === 'NISN' ? 'SISWA' : newRole],
          className: newIdentifierKind === 'NISN' ? newClassName.trim() || null : null,
          password: newPassword,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: PublicAccount;
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal menambah akun baru.' });
        return;
      }

      setAccounts((prev) => [...prev, body.data!]);
      notifyStrukturChanged();
      setNewName('');
      setNewIdentifier('');
      setNewClassName('');
      setNewPassword('');
      setShowCreateForm(false);
      setFeedback({
        tone: 'ok',
        message: `Akun ${body.data.displayName} berhasil ditambahkan dengan SSO internal.`,
      });
    } finally {
      setCreating(false);
    }
  }

  const visibleAccounts = accounts.filter((account) => {
    if (roleFilter !== 'ALL' && !account.roles.includes(roleFilter as RoleKey)) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      account.displayName.toLowerCase().includes(q) ||
      account.identifier.toLowerCase().includes(q)
    );
  });

  async function toggleRole(account: PublicAccount, role: RoleKey) {
    const hasRole = account.roles.includes(role);
    const nextRoles = hasRole
      ? account.roles.filter((r) => r !== role)
      : role === 'SISWA'
        ? (['SISWA'] as const)
        : [...account.roles.filter((r) => r !== 'SISWA'), role];

    if (nextRoles.length === 0) {
      setFeedback({ tone: 'error', message: 'Setiap akun wajib memiliki minimal satu role.' });
      return;
    }

    setBusyId(account.id);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/admin/accounts/${account.id}/roles`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ roles: nextRoles }),
      });

      const body = (await response.json().catch(() => null)) as {
        data?: PublicAccount;
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        setFeedback({
          tone: 'error',
          message: body?.error?.message ?? 'Gagal memperbarui role akun.',
        });
        return;
      }

      setAccounts((prev) => prev.map((item) => (item.id === account.id ? body.data! : item)));
      notifyStrukturChanged();
      setFeedback({
        tone: 'ok',
        message: `Role untuk ${account.displayName} diperbarui dan dicatat di audit log.`,
      });
    } catch {
      setFeedback({ tone: 'error', message: 'Tidak dapat menghubungi server.' });
    } finally {
      setBusyId(null);
    }
  }

  /** Reset oleh Admin setelah memverifikasi identitas langsung. Sandi sementara tampil sekali dan wajib diganti saat masuk. */
  async function resetSandi(account: PublicAccount) {
    setBusyId(account.id);
    setFeedback(null);
    setKonfirmasiReset(null);
    try {
      const response = await fetch(`/api/v1/admin/accounts/${account.id}/password`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      const body = (await response.json().catch(() => null)) as { data?: { temporaryPassword: string }; error?: { message?: string } } | null;
      if (!response.ok || !body?.data) {
        setFeedback({ tone: 'error', message: body?.error?.message ?? 'Gagal mereset kata sandi.' });
        return;
      }
      setSandiSementara({ nama: account.displayName, sandi: body.data.temporaryPassword });
    } catch {
      setFeedback({ tone: 'error', message: 'Tidak dapat menghubungi server.' });
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(account: PublicAccount) {
    setBusyId(account.id);
    setFeedback(null);
    try {
      const response = await fetch(`/api/v1/admin/accounts/${account.id}/status`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ isActive: !account.isActive }),
      });

      const body = (await response.json().catch(() => null)) as {
        data?: PublicAccount;
        error?: { message?: string };
      } | null;

      if (!response.ok || !body?.data) {
        setFeedback({
          tone: 'error',
          message: body?.error?.message ?? 'Gagal memperbarui status akun.',
        });
        return;
      }

      setAccounts((prev) => prev.map((item) => (item.id === account.id ? body.data! : item)));
      notifyStrukturChanged();
      setFeedback({
        tone: 'ok',
        message: `Status akun ${account.displayName} diubah menjadi ${body.data.isActive ? 'Aktif' : 'Nonaktif'}.`,
      });
    } catch {
      setFeedback({ tone: 'error', message: 'Tidak dapat menghubungi server.' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {sandiSementara ? (
        <div role="alert" className="rounded-xl border border-orange bg-cream p-4 text-sm text-ink">
          <p className="font-semibold">Kata sandi sementara untuk {sandiSementara.nama}</p>
          <p className="mt-2 font-mono text-lg tracking-wider">{sandiSementara.sandi}</p>
          <p className="mt-2 text-xs text-muted">Hanya tampil sekali. Serahkan langsung ke pemilik akun; ia wajib menggantinya saat masuk. Jangan kirim lewat grup atau tangkapan layar.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold" onClick={() => void navigator.clipboard?.writeText(sandiSementara.sandi)}>Salin</button>
            <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-xs" onClick={() => setSandiSementara(null)}>Sudah diserahkan, tutup</button>
          </div>
        </div>
      ) : null}
      <div
        role="status"
        aria-live="polite"
        className={`min-h-6 text-sm font-medium ${
          feedback?.tone === 'error' ? 'text-orange' : 'text-navy'
        }`}
      >
        {feedback?.message ?? ''}
      </div>

      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-navy">Daftar Akun dan Penugasan SSO</h2>
            <p className="mt-1 text-sm text-muted">
              Setiap akun terhubung ke penyedia SSO internal dan role yang diverifikasi di server.
              Perubahan role berlaku pada sesi login berikutnya.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowImportPanel((v) => !v);
                setShowCreateForm(false);
              }}
              className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
            >
              {showImportPanel ? 'Tutup Impor Massal' : 'Impor Massal Excel / CSV (Direkomendasikan)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((v) => !v);
                setShowImportPanel(false);
              }}
              className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:bg-line/40"
            >
              {showCreateForm ? 'Tutup Form' : '+ Tambah Satuan'}
            </button>
          </div>
        </div>

        {showImportPanel ? (
          <div className="mt-4 space-y-3 rounded-xl border-2 border-navy/25 bg-cream p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-navy">
                  Impor Massal Siswa &amp; Pegawai (Excel .xlsx / CSV)
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Tambahkan banyak akun siswa sekaligus tanpa input satu per satu. Format Excel (.xlsx)
                  direkomendasikan; CSV juga didukung.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/v1/admin/accounts/template?format=xlsx"
                  className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90"
                >
                  Unduh Template Excel (.xlsx)
                </a>
                <a
                  href="/api/v1/admin/accounts/template?format=csv"
                  className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-line/30"
                >
                  Template CSV
                </a>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                aria-label="Pilih file Excel atau CSV impor akun"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] ?? null);
                  setImportPreview(null);
                }}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
              />
              <button
                type="button"
                disabled={importBusy || !importFile}
                onClick={() => void handleBulkImport('preview')}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-navy hover:bg-line/30 disabled:opacity-50"
              >
                {importBusy ? 'Memvalidasi...' : 'Pratinjau & Validasi'}
              </button>
              <button
                type="button"
                disabled={importBusy || !importFile || (importPreview !== null && importPreview.totalValid === 0)}
                onClick={() => void handleBulkImport('commit')}
                className="rounded-lg bg-navy px-3.5 py-1.5 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-50"
              >
                {importBusy ? 'Menyimpan...' : 'Simpan Impor Massal'}
              </button>
            </div>

            {importPreview ? (
              <div className="space-y-2 text-xs">
                <p className="font-medium text-ink">
                  File: <strong>{importPreview.fileName}</strong> · Valid:{' '}
                  <strong className="text-navy">{importPreview.totalValid}</strong> · Bermasalah:{' '}
                  <strong className="text-orange">{importPreview.totalErrors}</strong>
                </p>
                {importPreview.errors.length > 0 ? (
                  <ul className="list-disc rounded-lg border border-orange/40 bg-surface p-2.5 pl-6 text-orange">
                    {importPreview.errors.slice(0, 8).map((err, idx) => (
                      <li key={idx}>
                        Baris {err.row}: {err.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {importPreview.preview.length > 0 ? (
                  <div className="overflow-x-auto rounded-lg border border-line bg-surface">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-line bg-cream text-muted">
                          <th className="px-2.5 py-1.5">Nama</th>
                          <th className="px-2.5 py-1.5">Identitas</th>
                          <th className="px-2.5 py-1.5">Role</th>
                          <th className="px-2.5 py-1.5">Kelas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {importPreview.preview.slice(0, 10).map((row) => (
                          <tr key={row.identifier}>
                            <td className="px-2.5 py-1.5 font-medium text-ink">{row.displayName}</td>
                            <td className="tabular px-2.5 py-1.5 text-muted">
                              {row.identifierKind}: {row.identifier}
                            </td>
                            <td className="px-2.5 py-1.5 text-ink">{ROLE_LABELS[row.role]}</td>
                            <td className="px-2.5 py-1.5 text-muted">{row.className ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {showCreateForm ? (
          <form
            onSubmit={handleCreateUser}
            className="mt-4 grid gap-3 rounded-lg border border-line bg-cream p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama lengkap"
              aria-label="Nama lengkap akun baru"
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <select
              aria-label="Jenis identitas SSO"
              value={newIdentifierKind}
              onChange={(e) => {
                const kind = e.target.value as 'NIP' | 'NISN';
                setNewIdentifierKind(kind);
                setNewRole(kind === 'NISN' ? 'SISWA' : 'GURU');
              }}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            >
              <option value="NIP">NIP (Pegawai)</option>
              <option value="NISN">NISN (Siswa)</option>
            </select>
            <input
              type="text"
              required
              value={newIdentifier}
              onChange={(e) => setNewIdentifier(e.target.value)}
              placeholder={newIdentifierKind === 'NIP' ? 'Nomor NIP' : 'Nomor NISN'}
              aria-label="Nomor NIP atau NISN"
              className="tabular rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            <select
              aria-label="Role awal"
              disabled={newIdentifierKind === 'NISN'}
              value={newIdentifierKind === 'NISN' ? 'SISWA' : newRole}
              onChange={(e) => setNewRole(e.target.value as RoleKey)}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink disabled:opacity-60"
            >
              {ROLE_KEYS.filter((r) => (newIdentifierKind === 'NISN' ? r === 'SISWA' : r !== 'SISWA')).map(
                (r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ),
              )}
            </select>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Kata sandi awal (min. 8)"
              aria-label="Kata sandi awal"
              className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
            />
            {newIdentifierKind === 'NISN' ? (
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Kelas siswa (contoh: XI TJKT 1)"
                aria-label="Kelas siswa"
                className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink sm:col-span-2"
              />
            ) : null}
            <div className="sm:col-span-2 lg:col-span-5">
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-cream hover:bg-navy/90 disabled:opacity-60"
              >
                {creating ? 'Menyimpan...' : 'Simpan User Baru'}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <select
            aria-label="Filter role akun"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
          >
            <option value="ALL">Semua Role</option>
            {ROLE_KEYS.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau NIP/NISN..."
            aria-label="Cari akun pengguna"
            className="rounded-lg border border-line bg-cream px-3 py-1.5 text-xs text-ink"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="py-2.5 pr-4 font-semibold">Pengguna</th>
                <th className="py-2.5 pr-4 font-semibold">Identitas SSO</th>
                <th className="py-2.5 pr-4 font-semibold">Penugasan Role</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visibleAccounts.map((account) => {
                const isSelf = account.id === currentUserId;
                const isStudentAccount = account.identifierKind === 'NISN';
                const disabled = busyId === account.id;

                return (
                  <tr key={account.id} className="align-top">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-ink">{account.displayName}</p>
                      <p className="text-xs text-muted">
                        {isSelf ? 'Akun Anda saat ini' : account.ssoSubject}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="tabular font-medium text-ink">
                        {account.identifierKind}: {account.identifier}
                      </p>
                      <p className="text-xs text-muted">
                        {SSO_PROVIDER_LABELS[account.ssoProvider]}
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1.5">
                        {ROLE_KEYS.map((role) => {
                          const active = account.roles.includes(role);
                          const lockStudent = isStudentAccount && role !== 'SISWA';
                          const lockStaffStudent = !isStudentAccount && role === 'SISWA';
                          const lockSelfAdmin = isSelf && role === 'ADMIN_IT';
                          const btnDisabled =
                            disabled || lockStudent || lockStaffStudent || lockSelfAdmin;

                          return (
                            <button
                              key={role}
                              type="button"
                              disabled={btnDisabled}
                              onClick={() => void toggleRole(account, role)}
                              aria-pressed={active}
                              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                active
                                  ? 'border-navy bg-navy text-cream'
                                  : 'border-line bg-cream text-muted hover:border-navy hover:text-ink'
                              }`}
                            >
                              {ROLE_LABELS[role]}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        disabled={disabled || isSelf}
                        onClick={() => void toggleActive(account)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                          account.isActive
                            ? 'border-line bg-green text-ink hover:bg-green/80'
                            : 'border-line bg-orange text-ink hover:bg-orange/80'
                        }`}
                      >
                        {account.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      {isSelf || !canResetPassword ? null : konfirmasiReset === account.id ? (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs">
                          <span className="text-muted">Sudah cek identitas?</span>
                          <button type="button" disabled={disabled} onClick={() => void resetSandi(account)} className="rounded-lg border border-line bg-orange px-2 py-1 font-semibold text-ink">Ya, reset</button>
                          <button type="button" onClick={() => setKonfirmasiReset(null)} className="rounded-lg border border-line px-2 py-1 text-ink">Batal</button>
                        </span>
                      ) : (
                        <button type="button" disabled={disabled} onClick={() => setKonfirmasiReset(account.id)} className="ml-2 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-cream disabled:opacity-50">
                          Reset sandi
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-navy">Matriks Akses Modul per Role</h2>
        <p className="mt-1 text-sm text-muted">
          Acuan otorisasi server untuk setiap kombinasi role dan modul sekolah. Role Siswa hanya
          memiliki akses ke beranda siswa miliknya sendiri dan halaman Kehadiran saya di PRESTA.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-2 pr-3 font-semibold">Role</th>
                {MODULE_KEYS.map((moduleKey) => (
                  <th key={moduleKey} className="px-2 py-2 text-center font-semibold">
                    {MODULE_LABELS[moduleKey]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ROLE_KEYS.map((role) => (
                <tr key={role}>
                  <td className="py-2.5 pr-3 font-medium text-ink">{ROLE_LABELS[role]}</td>
                  {MODULE_KEYS.map((moduleKey) => {
                    const allowed = MODULE_ACCESS_MATRIX[role].includes(moduleKey);
                    return (
                      <td key={moduleKey} className="px-2 py-2.5 text-center">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 font-medium ${
                            allowed
                              ? 'border-line bg-green text-ink'
                              : 'border-line bg-cream text-muted'
                          }`}
                        >
                          {allowed ? 'Diizinkan' : 'Ditolak'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
