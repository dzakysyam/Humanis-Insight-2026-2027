/**
 * Aturan kata sandi baru untuk akun Humanis (berlaku untuk ganti sandi, reset, dan sandi awal).
 * Dibuat sederhana supaya bisa diikuti siswa: minimal 8 karakter, ada huruf dan angka,
 * tidak sama dengan NIP/NISN/nama pengguna, dan bukan sandi yang sangat umum.
 */
const UMUM = new Set(['12345678', '123456789', 'password', 'password1', 'qwerty123', 'tiaranusa', 'tiaranusa1', 'smktiaranusa', 'bismillah', '11111111', '00000000', 'admin123']);

export function periksaSandiBaru(sandi: string, konteks: { identifier?: string | null; username?: string | null } = {}): string[] {
  const galat: string[] = [];
  if (sandi.length < 8) galat.push('Minimal 8 karakter.');
  if (sandi.length > 128) galat.push('Maksimal 128 karakter.');
  if (!/[A-Za-z]/.test(sandi) || !/\d/.test(sandi)) galat.push('Gabungkan huruf dan angka.');
  const kecil = sandi.toLowerCase();
  for (const id of [konteks.identifier, konteks.username]) {
    if (id && id.length >= 3 && kecil.includes(id.toLowerCase())) {
      galat.push('Jangan memakai NIP, NISN, NIS, atau nama pengguna di dalam kata sandi.');
      break;
    }
  }
  if (UMUM.has(kecil)) galat.push('Kata sandi ini terlalu umum.');
  return galat;
}

/** Huruf dan angka yang mudah dibaca (tanpa 0/O, 1/l/I) untuk sandi sementara. */
const ABJAD = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function buatSandiSementara(acak: (n: number) => Uint8Array, panjang = 12): string {
  for (;;) {
    const b = acak(panjang * 2);
    let s = '';
    for (let i = 0; i < b.length && s.length < panjang; i++) {
      const v = b[i]!;
      if (v < 248) s += ABJAD[v % ABJAD.length];
    }
    if (s.length === panjang && /[A-Za-z]/.test(s) && /\d/.test(s)) return s;
  }
}
