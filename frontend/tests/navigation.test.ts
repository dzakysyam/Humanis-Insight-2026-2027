import { describe, expect, it } from 'vitest';
import { visibleNavGroups } from '../src/lib/navigation';

function allHrefs(roles: Parameters<typeof visibleNavGroups>[0]): string[] {
  return visibleNavGroups(roles).flatMap((group) => group.items.map((item) => item.href));
}

describe('navigasi berbasis role', () => {
  it('menampilkan 3 grup lengkap untuk Kepala Sekolah sesuai desain navbar terpadu', () => {
    const groups = visibleNavGroups(['KEPALA_SEKOLAH']).map((group) => group.key);
    expect(groups).toEqual([
      'UMUM',
      'PENGAWASAN & EVALUASI',
      'SISTEM',
    ]);

    const hrefs = allHrefs(['KEPALA_SEKOLAH']);
    expect(hrefs).toContain('/dashboard');
    expect(hrefs).toContain('/modul');
    expect(hrefs).toContain('/modul/tata_usaha');
    expect(hrefs).toContain('/modul/alumni');
    expect(hrefs).toContain('/modul/epoint');
    expect(hrefs).toContain('/modul/presta');
    expect(hrefs).toContain('/modul/riasec');
    expect(hrefs).toContain('/modul/eraport');
    expect(hrefs).toContain('/humanis/persetujuan');
    expect(hrefs).toContain('/humanis/monitoring');
    expect(hrefs).toContain('/akun');
    // Pengaturan Akun, Sistem, dan Master Data sudah digabung ke stack nav /akun.
    expect(hrefs).not.toContain('/pengaturan');
    expect(hrefs).not.toContain('/humanis/master-bidang');
    expect(hrefs).not.toContain('/humanis/master-kpi');
    expect(hrefs).not.toContain('/humanis/pengaturan-sistem');
  });

  it('memisahkan hak akses navigasi Admin dari Guru, BK, dan Tata Usaha', () => {
    const adminHrefs = allHrefs(['ADMIN_IT']);
    expect(adminHrefs).toContain('/akun');
    expect(adminHrefs).toContain('/modul/tata_usaha');
    expect(adminHrefs).toContain('/modul/alumni');
    expect(adminHrefs).toContain('/modul/epoint');
    expect(adminHrefs).toContain('/modul/presta');
    expect(adminHrefs).toContain('/modul/riasec');

    const guruHrefs = allHrefs(['GURU']);
    expect(guruHrefs).not.toContain('/pengaturan');
    expect(guruHrefs).not.toContain('/humanis/persetujuan');
    expect(guruHrefs).not.toContain('/humanis/monitoring');
    expect(guruHrefs).not.toContain('/modul/tata_usaha');
    expect(guruHrefs).not.toContain('/modul/alumni');

    const bkHrefs = allHrefs(['BK']);
    expect(bkHrefs).not.toContain('/pengaturan');
    expect(bkHrefs).not.toContain('/humanis/persetujuan');
    expect(bkHrefs).not.toContain('/humanis/monitoring');

    const tuHrefs = allHrefs(['TATA_USAHA']);
    expect(tuHrefs).not.toContain('/pengaturan');
    expect(tuHrefs).not.toContain('/humanis/persetujuan');
    expect(tuHrefs).not.toContain('/humanis/monitoring');
    expect(tuHrefs).not.toContain('/modul/epoint');
    expect(tuHrefs).not.toContain('/modul/presta');
  });

  it('membatasi role Siswa ke Beranda Siswa, Pengaturan Akun, dan portal SSO yang tersaring hak akses', () => {
    const siswaHrefs = allHrefs(['SISWA']);
    // Portal /modul hanya menampilkan modul yang lolos canAccessModule (SISWA: PRESTA, CR-002).
    expect(siswaHrefs).toEqual(['/siswa', '/akun', '/modul']);
    expect(siswaHrefs).not.toContain('/dashboard');
    expect(siswaHrefs).not.toContain('/pengaturan');
    expect(allHrefs(['KEPALA_SEKOLAH'])).toContain('/akun');
    expect(allHrefs(['GURU'])).toContain('/akun');
  });
});
