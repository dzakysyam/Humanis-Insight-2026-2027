import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, writeSync } from 'node:fs';
import path from 'node:path';
import { buatSandiSementara } from '../src/domain/identity/password-policy';
import { ScryptPasswordHasher } from '../src/infrastructure/auth/scrypt-password-hasher';
import { createPrismaClient } from '../src/infrastructure/persistence/prisma';
import { bacaCsvSiswa, rencanakanAkunSiswa, ringkasRencana } from './lib/rencana-akun-siswa';

/**
 * Akun SSO siswa dari data PRESTA.
 *
 *   SISWA_PRESTA_FILE=/srv/rahasia/siswa-presta.csv npm run db:seed:siswa            # pratinjau, tidak menulis apa pun
 *   SISWA_PRESTA_FILE=... KREDENSIAL_FILE=/srv/rahasia/kredensial-siswa.csv npm run db:seed:siswa -- --terapkan
 *
 * - CSV dibuat dari PRESTA: `npm run ekspor:siswa-humanis -- /srv/rahasia/siswa-presta.csv` (di repo presta-v2).
 * - Pratinjau mencetak jumlah saja (cocok, baru, konflik, belum terpetakan), tanpa nama atau NIS.
 * - --terapkan membuat akun baru: nama pengguna = NIS, peran SISWA, sandi sementara unik yang WAJIB diganti saat masuk.
 *   Sandi sementara hanya ditulis ke KREDENSIAL_FILE (izin 600, di luar repo, tidak boleh sudah ada) untuk dibagikan sekolah
 *   lewat jalur privat. Akun yang sudah ada tidak diubah dan kata sandinya tidak disentuh.
 * - Aman dijalankan ulang: akun yang sudah dibuat terhitung "cocok", tidak dibuat dua kali.
 */
async function main() {
  const file = process.env.SISWA_PRESTA_FILE;
  if (!file) throw new Error('SISWA_PRESTA_FILE wajib diisi.');
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL atau DIRECT_URL wajib diisi.');
  const terapkan = process.argv.includes('--terapkan');
  const siswa = bacaCsvSiswa(readFileSync(file, 'utf8'));
  const prisma = createPrismaClient(url);
  try {
    const users = await prisma.user.findMany({ include: { userRoles: { include: { role: { select: { key: true } } } } } });
    const rencana = rencanakanAkunSiswa(
      siswa,
      users.map((u) => ({ id: u.id, username: u.username, studentId: u.studentId, displayName: u.displayName, roles: u.userRoles.map((r) => r.role.key) })),
    );
    console.log(JSON.stringify({ mode: terapkan ? 'terapkan' : 'pratinjau', totalBaris: siswa.length, ...ringkasRencana(rencana) }));
    if (rencana.konflik.length) console.log('Konflik perlu diperiksa manual di admin Humanis; daftar NIS tidak dicetak di log.');
    if (!terapkan) return;

    const keluar = process.env.KREDENSIAL_FILE;
    if (!keluar) throw new Error('KREDENSIAL_FILE wajib diisi untuk --terapkan.');
    const abs = path.resolve(keluar);
    if (abs.startsWith(path.resolve(process.cwd(), '..'))) throw new Error('KREDENSIAL_FILE harus di luar folder repo.');
    if (existsSync(abs)) throw new Error('KREDENSIAL_FILE sudah ada; pakai nama baru supaya kredensial lama tidak tertimpa.');
    const peran = await prisma.role.upsert({ where: { key: 'SISWA' }, update: {}, create: { key: 'SISWA', label: 'Siswa' } });
    const hasher = new ScryptPasswordHasher();
    // Berkas dibuka lebih dulu (gagal bila sudah ada) dan ditulis per akun, supaya sandi sementara tidak hilang bila proses terhenti.
    const fd = openSync(abs, 'wx', 0o600);
    writeSync(fd, 'nis;nama;kelas;nama_pengguna;sandi_sementara\n');
    let dibuat = 0;
    try {
    for (const b of rencana.baru) {
      const sandi = buatSandiSementara((n) => randomBytes(n));
      await prisma.user.create({
        data: {
          username: b.username,
          displayName: b.nama,
          passwordHash: hasher.hash(sandi),
          mustChangePassword: true,
          ssoProvider: 'INTERNAL_NISN',
          ssoSubject: `humanis:user:${b.username}`,
          studentId: b.nis,
          className: b.kelas,
          positionTitle: 'Siswa',
          isActive: true,
          isDemo: false,
          userRoles: { create: [{ roleId: peran.id, grantNote: 'Akun siswa dari data PRESTA' }] },
        },
      });
      writeSync(fd, `${[b.nis, b.nama, b.kelas ?? '', b.username, sandi].map((x) => x.replace(/[;\r\n]/g, ' ')).join(';')}\n`);
      dibuat += 1;
    }
    } finally {
      closeSync(fd);
    }
    console.log(JSON.stringify({ dibuat, kredensial: 'ditulis ke KREDENSIAL_FILE (izin 600)' }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
