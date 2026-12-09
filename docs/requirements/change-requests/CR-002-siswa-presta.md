# CR-002 · Siswa boleh membuka PRESTA (halaman Kehadiran saya)

- Tanggal: 9 Desember 2026
- Diminta: PM Kelompok 1 (master prompt integrasi SSO Humanis, PRESTA, dan UI)
- Perubahan: matriks akses modul `SISWA: []` menjadi `SISWA: ['PRESTA']`.
- Cakupan di PRESTA: siswa hanya melihat riwayat kehadirannya sendiri (`/saya`). Akun siswa dikaitkan lewat
  klaim `studentId` (= NIS PRESTA), tidak pernah lewat nama. Siswa tanpa data PRESTA yang cocok mendapat halaman
  penolakan dengan tombol kembali ke Humanis. Sekretaris kelas tetap memakai tugas yang diberikan Admin PRESTA.
- Yang tidak berubah: siswa tetap tidak bisa membuka dasbor, kelas, laporan, atau data siswa lain.
- Perlu persetujuan sekolah sebelum rilis.
