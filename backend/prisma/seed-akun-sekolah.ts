import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { createPrismaClient } from '../src/infrastructure/persistence/prisma';

/**
 * Memuat akun sekolah sungguhan (dari daftar akun aplikasi lama) ke Humanis sebagai akun SSO.
 *
 *   AKUN_SEKOLAH_FILE=/srv/rahasia/akun-sekolah.local.json npm run db:seed:akun
 *   ... npm run db:seed:akun -- --reset-sandi   # timpa kata sandi dengan isi berkas
 *
 * - Berkas berisi hash scrypt (format Humanis), BUKAN kata sandi polos. Simpan di luar repo.
 * - Akun dicocokkan lewat nama pengguna. Menjalankan ulang tidak menimpa kata sandi yang sudah
 *   diganti pengguna, kecuali diberi --reset-sandi.
 * - Peran di berkas ditambahkan; peran lain yang sudah diberikan Admin tidak dicabut.
 * - Boleh dijalankan di produksi (ini bukan data sintetis), tetapi wajib DATABASE_URL.
 */
const Akun = z
  .object({
    username: z.string().regex(/^[a-z0-9._@-]{3,80}$/),
    namaPenggunaLama: z.string().optional(),
    nama: z.string().min(2).max(120),
    peran: z.array(z.enum(['KEPALA_SEKOLAH', 'ADMIN_IT', 'BK', 'GURU', 'TATA_USAHA', 'SISWA'])),
    aplikasiAsal: z.string(),
    aktif: z.boolean(),
    passwordHash: z.string().regex(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/, 'passwordHash harus hash scrypt format Humanis'),
    presta: z.record(z.string(), z.unknown()).optional(),
    catatan: z.string().optional(),
  })
  .strict();
const Berkas = z.object({ versi: z.literal(1), dibuat: z.string(), sumber: z.string(), akun: z.array(Akun).min(1) }).strict();

const LABEL: Record<string, string> = {
  KEPALA_SEKOLAH: 'Kepala Sekolah',
  ADMIN: 'Administrator',
  BK: 'Bimbingan dan Konseling',
  GURU: 'Guru',
  TATA_USAHA: 'Tata Usaha',
  SISWA: 'Siswa',
};

async function main() {
  const file = process.env.AKUN_SEKOLAH_FILE;
  if (!file) throw new Error('AKUN_SEKOLAH_FILE wajib diisi (jalur berkas akun-sekolah.local.json).');
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL atau DIRECT_URL wajib diisi.');
  const resetSandi = process.argv.includes('--reset-sandi');
  const data = Berkas.parse(JSON.parse(readFileSync(file, 'utf8')));
  const prisma = createPrismaClient(url);
  let dibuat = 0;
  let diperbarui = 0;
  try {
    for (const [key, label] of Object.entries(LABEL)) {
      await prisma.role.upsert({ where: { key }, update: {}, create: { key, label } });
    }
    const roleId = new Map((await prisma.role.findMany()).map((r: { key: string; id: string }) => [r.key, r.id]));

    for (const a of data.akun) {
      const ada = await prisma.user.findUnique({ where: { username: a.username } });
      const user = ada
        ? await prisma.user.update({
            where: { id: ada.id },
            data: {
              displayName: ada.displayName || a.nama,
              isActive: a.aktif,
              isDemo: false,
              ...(resetSandi ? { passwordHash: a.passwordHash } : {}),
            },
          })
        : await prisma.user.create({
            data: {
              username: a.username,
              displayName: a.nama,
              positionTitle: a.nama,
              passwordHash: a.passwordHash,
              ssoProvider: 'INTERNAL_NIP',
              ssoSubject: `humanis:user:${a.username}`,
              isActive: a.aktif,
              isDemo: false,
            },
          });
      for (const r of a.peran) {
        const id = roleId.get(r);
        if (!id) continue;
        await prisma.userRole.upsert({
          where: { userId_roleId: { userId: user.id, roleId: id } },
          update: {},
          create: { userId: user.id, roleId: id, grantNote: `Impor akun ${a.aplikasiAsal}` },
        });
      }
      if (ada) diperbarui += 1;
      else dibuat += 1;
    }
    console.log(JSON.stringify({ dibuat, diperbarui, resetSandi, nonaktif: data.akun.filter((a) => !a.aktif).length }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
