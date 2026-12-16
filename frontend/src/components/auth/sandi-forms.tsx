'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';

/**
 * Halaman lupa sandi, buat sandi baru dari tautan email, dan ganti sandi (termasuk wajib ganti sandi sementara).
 * Tata letak mengikuti pola halaman pemulihan akun kampus: logo di atas, judul biru besar, satu isian, satu tombol.
 */

async function kirim<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' });
  const j = (await r.json().catch(() => null)) as { data?: T; error?: { message?: string; details?: string[] } } | null;
  if (!r.ok) throw new Error(j?.error?.message ?? 'Terjadi galat. Coba lagi sebentar.');
  return j?.data as T;
}

function Kerangka({ judul, penjelasan, children }: { judul: string; penjelasan: ReactNode; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-white px-5 py-12 text-left sm:py-20" style={{ hyphens: "manual" }}>
      <div className="mx-auto w-full max-w-[580px]">
        <div className="mb-10 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-tiara-nusa.webp" alt="Logo SMK Tiara Nusa One" width={64} height={64} className="h-16 w-16 rounded-full object-cover" />
          <div className="leading-tight">
            <p className="text-[15px] font-extrabold text-navy">Humanis Insight</p>
            <p className="text-[12.5px] font-semibold text-muted">SMK Tiara Nusa One</p>
          </div>
        </div>
        <h1 className="text-[28px] font-bold leading-tight text-[#1d5fd6] sm:text-[32px]">{judul}</h1>
        <div className="mt-2 text-[14.5px] font-medium leading-relaxed text-ink">{penjelasan}</div>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}

const kelasInput =
  'block w-full rounded-md border border-[#d7dce3] bg-white px-4 py-3 text-[15px] text-ink placeholder:text-[#9aa3af] focus:border-[#1d5fd6] focus:outline-none focus:ring-4 focus:ring-[#1d5fd6]/15';
const kelasTombol =
  'mt-6 flex w-full items-center justify-center rounded-md bg-[#1d5fd6] px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#174fb4] disabled:cursor-not-allowed disabled:bg-[#8fb1ee]';

function Pesan({ jenis, children }: { jenis: 'ok' | 'galat'; children: ReactNode }) {
  return (
    <p role={jenis === 'galat' ? 'alert' : 'status'} className={`mt-4 rounded-md border px-4 py-3 text-[13.5px] leading-relaxed ${jenis === 'galat' ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
      {children}
    </p>
  );
}

function KembaliMasuk() {
  return (
    <p className="mt-5 text-center">
      <a href="/masuk" className="text-[14.5px] font-medium text-[#1d5fd6] hover:underline">Kembali ke halaman masuk</a>
    </p>
  );
}

function SandiBaru({ id, label, nilai, ubah, auto = 'new-password' }: { id: string; label: string; nilai: string; ubah: (v: string) => void; auto?: string }) {
  const [lihat, setLihat] = useState(false);
  return (
    <div className="mt-5">
      <label htmlFor={id} className="mb-2 block text-[14px] text-[#8b95a3]">{label}</label>
      <div className="relative">
        <input id={id} type={lihat ? 'text' : 'password'} autoComplete={auto} className={`${kelasInput} pr-24`} value={nilai} onChange={(e) => ubah(e.target.value)} maxLength={128} required />
        <button type="button" onClick={() => setLihat((v) => !v)} className="absolute inset-y-0 right-2 my-auto h-9 rounded px-3 text-[13px] font-semibold text-[#1d5fd6] hover:bg-[#1d5fd6]/10" aria-pressed={lihat}>
          {lihat ? 'Sembunyikan' : 'Tampilkan'}
        </button>
      </div>
    </div>
  );
}

const ATURAN = 'Minimal 8 karakter, gabungan huruf dan angka, dan tidak memuat NIP/NISN/NIS atau nama pengguna.';

export function FormLupaSandi() {
  const [id, setId] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState<{ jenis: 'ok' | 'galat'; teks: string } | null>(null);
  async function kirimForm(e: FormEvent) {
    e.preventDefault();
    if (!id.trim()) {
      setHasil({ jenis: 'galat', teks: 'Isi NIP, NISN, NIS, atau nama pengguna terlebih dahulu.' });
      return;
    }
    setSibuk(true);
    setHasil(null);
    try {
      const r = await kirim<{ message: string }>('/api/v1/auth/lupa-sandi', { identifier: id.trim() });
      setHasil({ jenis: 'ok', teks: r.message });
    } catch (err) {
      setHasil({ jenis: 'galat', teks: err instanceof Error ? err.message : 'Gagal mengirim.' });
    } finally {
      setSibuk(false);
    }
  }
  return (
    <Kerangka
      judul="Lupa Kata Sandi?"
      penjelasan="Masukkan NIP, NISN, NIS, atau nama pengguna Anda. Kami kirimkan tautan untuk membuat kata sandi baru ke email yang terdaftar di akun. Belum punya email terdaftar? Minta Admin Sekolah mereset kata sandi dengan menunjukkan identitas."
    >
      <form onSubmit={kirimForm} noValidate>
        <label htmlFor="identifier" className="mb-2 block text-[14px] text-[#8b95a3]">NIP / NISN / NIS / Nama pengguna</label>
        <input id="identifier" className={kelasInput} placeholder="Contoh: 1987xxxxxxxxxxxx atau admin.presta" autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} maxLength={64} required />
        <p className="mt-1.5 text-[12px] text-ink">Isi sama seperti saat masuk ke Humanis.</p>
        <button type="submit" className={kelasTombol} disabled={sibuk}>{sibuk ? 'Mengirim...' : 'Kirim Tautan Reset Kata Sandi'}</button>
        {hasil ? <Pesan jenis={hasil.jenis}>{hasil.teks}</Pesan> : null}
      </form>
      <KembaliMasuk />
    </Kerangka>
  );
}

export function FormResetSandi() {
  const [token, setToken] = useState<string | null>(null);
  const [sandi, setSandi] = useState('');
  const [ulang, setUlang] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState<{ jenis: 'ok' | 'galat'; teks: string } | null>(null);
  const [selesai, setSelesai] = useState(false);
  useEffect(() => {
    const m = /(?:^|[#&])t=([A-Za-z0-9_-]{40,60})/.exec(window.location.hash);
    if (m) setToken(m[1]!);
    else setHasil({ jenis: 'galat', teks: 'Tautan tidak lengkap. Buka lagi tautan dari email, atau minta tautan baru.' });
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  async function kirimForm(e: FormEvent) {
    e.preventDefault();
    if (!token) {
      setHasil({ jenis: 'galat', teks: 'Tautan reset tidak valid atau sudah kedaluwarsa.' });
      return;
    }
    if (!sandi || !ulang) {
      setHasil({ jenis: 'galat', teks: 'Lengkapi kata sandi baru dan konfirmasinya.' });
      return;
    }
    if (sandi !== ulang) {
      setHasil({ jenis: 'galat', teks: 'Ulangi kata sandi baru dengan isi yang sama.' });
      return;
    }
    setSibuk(true);
    setHasil(null);
    try {
      await kirim('/api/v1/auth/reset-sandi', { token, next: sandi });
      setSelesai(true);
    } catch (err) {
      setHasil({ jenis: 'galat', teks: err instanceof Error ? err.message : 'Gagal menyimpan.' });
    } finally {
      setSibuk(false);
    }
  }
  return (
    <Kerangka judul="Buat Kata Sandi Baru" penjelasan={<>Tautan ini hanya bisa dipakai sekali dan berlaku 30 menit. {ATURAN}</>}>
      {selesai ? (
        <>
          <Pesan jenis="ok">Kata sandi baru tersimpan. Silakan masuk dengan kata sandi baru.</Pesan>
          <a href="/masuk" className={kelasTombol}>Masuk</a>
        </>
      ) : (
        <form onSubmit={kirimForm} noValidate>
          <SandiBaru id="baru" label="Kata sandi baru" nilai={sandi} ubah={setSandi} />
          <SandiBaru id="ulang" label="Ulangi kata sandi baru" nilai={ulang} ubah={setUlang} />
          <button type="submit" className={kelasTombol} disabled={sibuk}>{sibuk ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</button>
          {hasil ? <Pesan jenis={hasil.jenis}>{hasil.teks} {hasil.jenis === 'galat' ? <a className="font-semibold underline" href="/lupa-sandi">Minta tautan baru</a> : null}</Pesan> : null}
        </form>
      )}
      <KembaliMasuk />
    </Kerangka>
  );
}

export function FormGantiSandi({ wajib, returnTo }: { wajib: boolean; returnTo: string | null }) {
  const [lama, setLama] = useState('');
  const [sandi, setSandi] = useState('');
  const [ulang, setUlang] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [hasil, setHasil] = useState<{ jenis: 'ok' | 'galat'; teks: string } | null>(null);
  async function kirimForm(e: FormEvent) {
    e.preventDefault();
    if (!lama || !sandi || !ulang) {
      setHasil({ jenis: 'galat', teks: 'Lengkapi seluruh kolom kata sandi terlebih dahulu.' });
      return;
    }
    if (sandi !== ulang) {
      setHasil({ jenis: 'galat', teks: 'Ulangi kata sandi baru dengan isi yang sama.' });
      return;
    }
    setSibuk(true);
    setHasil(null);
    try {
      await kirim('/api/v1/account/password', { current: lama, next: sandi });
      setHasil({ jenis: 'ok', teks: 'Kata sandi berhasil diganti. Mengalihkan...' });
      window.setTimeout(() => window.location.assign(returnTo ?? '/dashboard'), 900);
    } catch (err) {
      setHasil({ jenis: 'galat', teks: err instanceof Error ? err.message : 'Gagal menyimpan.' });
      setSibuk(false);
    }
  }
  return (
    <Kerangka
      judul={wajib ? 'Ganti Kata Sandi Sementara' : 'Ubah Kata Sandi'}
      penjelasan={wajib ? <>Akun Anda memakai kata sandi sementara dari sekolah. Buat kata sandi pribadi dulu sebelum membuka modul. {ATURAN}</> : ATURAN}
    >
      <form onSubmit={kirimForm} noValidate>
        <SandiBaru id="lama" label={wajib ? 'Kata sandi sementara' : 'Kata sandi saat ini'} nilai={lama} ubah={setLama} auto="current-password" />
        <SandiBaru id="baru" label="Kata sandi baru" nilai={sandi} ubah={setSandi} />
        <SandiBaru id="ulang" label="Ulangi kata sandi baru" nilai={ulang} ubah={setUlang} />
        <button type="submit" className={kelasTombol} disabled={sibuk}>{sibuk ? 'Menyimpan...' : 'Simpan Kata Sandi'}</button>
        {hasil ? <Pesan jenis={hasil.jenis}>{hasil.teks}</Pesan> : null}
      </form>
      {wajib ? (
        <p className="mt-5 text-center">
          <button
            type="button"
            className="text-[14px] text-[#8b95a3] hover:underline"
            onClick={async () => {
              await fetch('/api/v1/session', { method: 'DELETE', credentials: 'same-origin' }).catch(() => undefined);
              window.location.assign('/masuk');
            }}
          >
            Bukan akun Anda? Keluar
          </button>
        </p>
      ) : (
        <p className="mt-5 text-center"><a href="/akun" className="text-[14.5px] font-medium text-[#1d5fd6] hover:underline">Kembali ke akun</a></p>
      )}
    </Kerangka>
  );
}
