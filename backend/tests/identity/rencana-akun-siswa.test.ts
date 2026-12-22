import { describe, expect, it } from 'vitest';
import { bacaCsvSiswa, rencanakanAkunSiswa, ringkasRencana } from '../../prisma/lib/rencana-akun-siswa';

/** Data sintetis. */
const siswa = [
  { nis: '2627.10.001.0001', nama: 'Siswa Sintetis A', kelas: 'X UJI 1', status: 'AKTIF' },
  { nis: '2627.10.001.0002', nama: 'Siswa Sintetis B', kelas: 'X UJI 1', status: 'AKTIF' },
  { nis: '2627.10.001.0002', nama: 'Siswa Sintetis B2', kelas: 'X UJI 2', status: 'AKTIF' },
  { nis: '2627.10.001.0003', nama: 'Siswa Kembar', kelas: 'X UJI 2', status: 'AKTIF' },
  { nis: '2627.10.001.0004', nama: 'Siswa Kembar', kelas: 'X UJI 3', status: 'AKTIF' },
  { nis: '2627 10 001 0005', nama: 'Siswa Spasi', kelas: null, status: 'AKTIF' },
  { nis: '2627.10.001.0006', nama: 'Siswa Lulus', kelas: null, status: 'LULUS' },
  { nis: 'admin.presta', nama: 'Bentrok', kelas: null, status: 'AKTIF' },
  { nis: '2627.10.001.0007', nama: 'Siswa Lama Tanpa Nis', kelas: null, status: 'AKTIF' },
];
const akun = [
  { id: 'u1', username: '2627.10.001.0001', studentId: '2627.10.001.0001', displayName: 'Siswa Sintetis A', roles: ['SISWA'] },
  { id: 'u2', username: 'admin.presta', studentId: null, displayName: 'Admin', roles: ['ADMIN_IT'] },
  { id: 'u3', username: 'sekretaris.lama', studentId: null, displayName: 'Siswa Lama Tanpa Nis', roles: ['SISWA'] },
];

describe('rencana akun siswa dari PRESTA', () => {
  it('mencocokkan lewat NIS, tidak pernah lewat nama saja', () => {
    const r = rencanakanAkunSiswa(siswa, akun);
    expect(ringkasRencana(r)).toEqual({ cocok: 1, baru: 2, konflik: 4, tidakTerpetakan: 1, tidakAktifDilewati: 1 });
    expect(r.cocok[0]!.akunId).toBe('u1');
    expect(r.baru.map((b) => b.username)).toEqual(['2627.10.001.0003', '2627.10.001.0004']);
    expect(r.konflik.map((k) => k.alasan).sort()).toEqual([
      'Ada akun siswa tanpa NIS dengan nama sama; periksa manual sebelum dikaitkan',
      'NIS ganda di data PRESTA',
      'NIS ganda di data PRESTA',
      'NIS sudah dipakai akun non-siswa',
    ]);
  });
  it('dijalankan ulang setelah akun dibuat: semua terhitung cocok, tidak ada akun baru', () => {
    const r1 = rencanakanAkunSiswa(siswa, akun);
    const sesudah = [...akun, ...r1.baru.map((b, i) => ({ id: `n${i}`, username: b.username, studentId: b.nis, displayName: b.nama, roles: ['SISWA'] }))];
    const r2 = rencanakanAkunSiswa(siswa, sesudah);
    expect(r2.baru).toHaveLength(0);
    expect(r2.cocok).toHaveLength(3);
  });
  it('membaca CSV ekspor PRESTA dengan BOM dan pemisah titik koma', () => {
    const d = bacaCsvSiswa('﻿nis;nama;kelas;status\n2627.10.001.0001;Siswa A;X UJI 1;AKTIF\n');
    expect(d).toEqual([{ nis: '2627.10.001.0001', nama: 'Siswa A', kelas: 'X UJI 1', status: 'AKTIF' }]);
  });
});
