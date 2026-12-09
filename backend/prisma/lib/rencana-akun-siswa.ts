/**
 * Rencana akun SSO siswa dari data siswa PRESTA. Murni (tanpa basis data) supaya bisa diuji dan dipratinjau.
 *
 * Aturan pencocokan (tidak pernah memakai nama saja):
 * - cocok      : akun Humanis dengan studentId = NIS atau nama pengguna = NIS (huruf kecil) sudah ada.
 * - baru       : NIS valid, belum ada akun, siswa aktif.
 * - konflik    : NIS ganda di berkas, NIS dipakai akun non-siswa, atau ada akun siswa tanpa NIS dengan nama sama
 *                (perlu diperiksa manual sebelum dikaitkan).
 * - tidakTerpetakan : NIS kosong atau tidak bisa dipakai sebagai nama pengguna.
 */
export type SiswaPresta = { readonly nis: string; readonly nama: string; readonly kelas: string | null; readonly status: string };
export type AkunAda = { readonly id: string; readonly username: string | null; readonly studentId: string | null; readonly displayName: string; readonly roles: readonly string[] };

export type RencanaAkunSiswa = {
  readonly cocok: { nis: string; akunId: string }[];
  readonly baru: { nis: string; username: string; nama: string; kelas: string | null }[];
  readonly konflik: { nis: string; alasan: string }[];
  readonly tidakTerpetakan: { nis: string; alasan: string }[];
  readonly dilewati: number;
};

export const POLA_USERNAME = /^[a-z0-9._@-]{3,80}$/;
const normNama = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function rencanakanAkunSiswa(siswa: readonly SiswaPresta[], akun: readonly AkunAda[]): RencanaAkunSiswa {
  const cocok: { nis: string; akunId: string }[] = [];
  const baru: { nis: string; username: string; nama: string; kelas: string | null }[] = [];
  const konflik: { nis: string; alasan: string }[] = [];
  const tidakTerpetakan: { nis: string; alasan: string }[] = [];
  let dilewati = 0;
  const out = { cocok, baru, konflik, tidakTerpetakan };
  const hitungNis = new Map<string, number>();
  for (const s of siswa) {
    const n = s.nis.trim().toLowerCase();
    if (n) hitungNis.set(n, (hitungNis.get(n) ?? 0) + 1);
  }
  const perStudentId = new Map(akun.filter((a) => a.studentId).map((a) => [a.studentId!.trim().toLowerCase(), a]));
  const perUsername = new Map(akun.filter((a) => a.username).map((a) => [a.username!.toLowerCase(), a]));
  const siswaTanpaNis = new Map<string, number>();
  for (const a of akun) if (a.roles.includes('SISWA') && !a.studentId) siswaTanpaNis.set(normNama(a.displayName), (siswaTanpaNis.get(normNama(a.displayName)) ?? 0) + 1);

  for (const s of siswa) {
    if (s.status.toUpperCase() !== 'AKTIF') {
      dilewati += 1;
      continue;
    }
    const nis = s.nis.trim();
    const kunci = nis.toLowerCase();
    if (!nis) {
      out.tidakTerpetakan.push({ nis: '', alasan: 'NIS kosong' });
      continue;
    }
    if ((hitungNis.get(kunci) ?? 0) > 1) {
      out.konflik.push({ nis, alasan: 'NIS ganda di data PRESTA' });
      continue;
    }
    const ada = perStudentId.get(kunci) ?? perUsername.get(kunci);
    if (ada) {
      if (!ada.roles.includes('SISWA')) out.konflik.push({ nis, alasan: 'NIS sudah dipakai akun non-siswa' });
      else out.cocok.push({ nis, akunId: ada.id });
      continue;
    }
    if (!POLA_USERNAME.test(kunci)) {
      out.tidakTerpetakan.push({ nis, alasan: 'NIS tidak bisa dipakai sebagai nama pengguna' });
      continue;
    }
    if (siswaTanpaNis.has(normNama(s.nama))) {
      out.konflik.push({ nis, alasan: 'Ada akun siswa tanpa NIS dengan nama sama; periksa manual sebelum dikaitkan' });
      continue;
    }
    out.baru.push({ nis, username: kunci, nama: s.nama.replace(/\s+/g, ' ').trim(), kelas: s.kelas });
  }
  return { ...out, dilewati };
}

export function ringkasRencana(r: RencanaAkunSiswa) {
  return { cocok: r.cocok.length, baru: r.baru.length, konflik: r.konflik.length, tidakTerpetakan: r.tidakTerpetakan.length, tidakAktifDilewati: r.dilewati };
}

/** CSV PRESTA (pemisah ; atau ,): kolom nis, nama, kelas, status. Baris pertama header. */
export function bacaCsvSiswa(teks: string): SiswaPresta[] {
  const baris = teks.replace(/^﻿/, '').split(/\r?\n/).filter((b) => b.trim());
  if (!baris.length) return [];
  const pisah = baris[0]!.includes(';') ? ';' : ',';
  const kepala = baris[0]!.split(pisah).map((k) => k.trim().toLowerCase());
  const idx = (k: string) => kepala.indexOf(k);
  const [iNis, iNama, iKelas, iStatus] = [idx('nis'), idx('nama'), idx('kelas'), idx('status')];
  if (iNis < 0 || iNama < 0) throw new Error('CSV wajib punya kolom nis dan nama.');
  return baris.slice(1).map((b) => {
    const c = b.split(pisah).map((x) => x.trim().replace(/^"|"$/g, ''));
    return { nis: c[iNis] ?? '', nama: c[iNama] ?? '', kelas: iKelas >= 0 ? c[iKelas] || null : null, status: iStatus >= 0 ? c[iStatus] || 'AKTIF' : 'AKTIF' };
  });
}
