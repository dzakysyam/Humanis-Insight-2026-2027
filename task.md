# TUGAS: LANJUTKAN EKOSISTEM APLIKASI SMK TIARA NUSA

Bertindak sebagai software engineer senior yang juga memahami arsitektur aplikasi, keamanan, database, UX, dan pengujian. Kerjakan proyek yang sudah ada. Jangan membuat ulang aplikasi dari nol dan jangan mengklaim integrasi selesai hanya karena ada mock, adapter, atau dokumen rancangan.

Saya memiliki dua repository terpisah:

1. Humanis Insight:
   https://github.com/dzakysyam/Humanis-Insight-2026-2027

   Fungsinya sebagai portal akses aplikasi sekolah, fondasi identitas dan hak akses, dashboard monitoring laporan bidang, serta tempat Kepala Sekolah memberi keputusan dan feedback.

2. smktiaranusaappsV2:
   https://github.com/dzakysyam/smktiaranusaappsV2

   Berisi source aplikasi bidang lama, Humanis PHP lama sebagai referensi migrasi, dan SENTRA di folder sentra-tu/ sebagai website Tata Usaha baru. Tracer Study direncanakan menjadi aplikasi bidang tersendiri di repository ini setelah struktur repo diperiksa.

Jangan menganggap kedua repository pasti tersedia dalam satu workspace. Periksa lokasi, status Git, branch, dan isi sebenarnya sebelum mengubah file. Jangan menimpa perubahan lokal milik orang lain.

## KEPUTUSAN PRODUK TERBARU

Urutan prioritas dari pihak sekolah adalah:

P1. Humanis Insight
P2. Tracer Study
P3. Tata Usaha, dengan fokus awal pada keuangan siswa

Instruksi ini adalah arah produk terbaru. Selaraskan dokumen lama yang masih menempatkan surat TU atau modul lain di depan keuangan, atau yang menggambarkan Humanis sebagai tempat seluruh transaksi bidang. Pertahankan fitur yang sudah ada, tetapi urutan pengembangan berikutnya harus mengikuti tiga prioritas di atas.

Pemisahan tanggung jawab:

- Humanis mengelola portal, akses, monitoring, metadata laporan, keputusan, dan feedback Kepala Sekolah.
- Aplikasi bidang mengelola pekerjaan, data operasional, laporan resmi, dan keputusan yang sudah diterima kembali dari Humanis.
- Tracer Study mengelola data alumni dan hasil pelacakan alumni.
- SENTRA mengelola tagihan, pembayaran, surat, arsip, dan laporan resmi TU.
- Humanis tidak menjadi salinan seluruh data siswa, data alumni, surat, atau transaksi keuangan.

Proposal dan SRS asli, jika tersedia di workspace, harus dibaca dan dibandingkan dengan instruksi terbaru ini. Catat konflik secara eksplisit. Jangan menganggap dokumen repo lama lebih baru daripada keputusan produk yang diberikan di sini. Untuk aturan bisnis yang belum disepakati sekolah, bangun struktur yang aman dan dapat dikonfigurasi tanpa mengarang nominal, kewenangan, atau kebijakan resmi.

## TARGET ALUR AKHIR

Alur login:

1. Pengguna membuka Humanis atau alamat langsung salah satu website bidang.
2. Jika belum memiliki sesi yang sah, pengguna diarahkan ke penyedia identitas pusat.
3. Setelah login, pengguna kembali ke alamat tujuan yang diizinkan.
4. Backend website tujuan memeriksa identitas dan izin untuk setiap tindakan.
5. Pengguna tidak perlu mengetik ulang kata sandi pada setiap website yang sudah terintegrasi.

Jangan menganggap cookie sesi Humanis yang sekarang otomatis berlaku di domain website bidang. Jangan membuat protokol SSO sendiri. Tentukan dan dokumentasikan penyedia identitas OIDC yang benar, klien tiap aplikasi, redirect URI, logout, pemetaan identitas, dan pemetaan role. Jika penyedia identitas nyata belum tersedia, uji alur memakai IdP lokal yang jelas berlabel pengembangan. Jangan mengunci login lama pada website produksi sebelum alur baru lulus pengujian dan rencana rollback tersedia.

Alur laporan:

1. Petugas membuat laporan di aplikasi bidang.
2. Aplikasi bidang menyimpan laporan dan versi resminya.
3. Setelah diajukan, backend bidang mengirim ringkasan laporan, periode, versi, dan identitas sumber ke Humanis.
4. Humanis memvalidasi kiriman dan menampilkan status penerimaan.
5. Kepala Sekolah meninjau, menyetujui, menolak jika memang diizinkan, atau meminta revisi disertai feedback.
6. Keputusan dikirim secara aman ke aplikasi bidang.
7. Aplikasi bidang mencatat keputusan resmi dan mengirim konfirmasi.
8. Humanis menampilkan status terkonfirmasi. Jika pengiriman atau konfirmasi gagal, tampilkan status tertunda atau gagal yang sebenarnya.

Gunakan identitas laporan dan versi yang stabil, autentikasi antarserver, izin keputusan khusus Kepala Sekolah, audit trail, idempotency, penanganan versi lama, retry yang aman, serta rekonsiliasi. Jangan tampilkan status disetujui final di Humanis sebelum aplikasi sumber mengonfirmasi keputusan tersebut. Jangan kirim data pribadi rinci jika ringkasan sudah cukup.

## P1: HUMANIS INSIGHT

Periksa implementasi nyata frontend, backend, sesi, RBAC, laporan, dan tes. Bedakan dengan jelas fitur yang sudah berfungsi, simulasi lokal, serta rancangan dalam dokumen.

Lanjutkan pekerjaan dalam urutan berikut:

1. Pastikan fondasi identitas dan otorisasi di backend benar.
2. Pisahkan izin membuka modul dari izin melakukan tindakan, khususnya keputusan laporan.
3. Siapkan alur login bersama dengan standar OIDC, tanpa menyebut sesi internal yang sekarang sebagai SSO lintas website jika memang belum demikian.
4. Selesaikan satu integrasi laporan dua arah yang benar-benar berjalan di lingkungan lokal dengan satu aplikasi bidang sebagai contoh.
5. Tampilkan status kiriman, keterlambatan data, keputusan, feedback, dan kegagalan integrasi secara jujur di dashboard Kepala Sekolah.
6. Setelah satu alur terbukti, jadikan kontraknya pola untuk bidang lain.

Jangan memberi Admin seluruh kewenangan Kepala Sekolah secara otomatis. Periksa matriks role yang ada dan tandai hak transaksi yang masih memerlukan keputusan sekolah.

Kriteria selesai untuk integrasi pertama:

- Laporan yang diajukan di aplikasi sumber muncul di Humanis dengan sumber, periode, dan versi yang benar.
- Pengguna tanpa izin tidak dapat mengirim atau memutuskan laporan.
- Kiriman berulang yang identik tidak membuat laporan ganda.
- Versi lama tidak dapat diputuskan.
- Keputusan Kepala Sekolah tercatat kembali di aplikasi sumber.
- Humanis baru menampilkan keputusan terkonfirmasi setelah menerima bukti dari sumber.
- Kegagalan jaringan dan retry dapat diuji tanpa menggandakan keputusan.

## P2: TRACER STUDY

Bangun Tracer Study sebagai aplikasi operasional tersendiri setelah memeriksa struktur smktiaranusaappsV2. Jangan memasukkan seluruh logika alumni ke Humanis. Data alumni yang mungkin ada di Epoint dapat menjadi kandidat sumber awal, tetapi jangan menyamakannya dengan data Tracer Study yang sudah terverifikasi.

Masalah yang ingin dipecahkan: banyak alumni enggan mengisi formulir panjang. Sistem harus mengurangi pekerjaan manual, tetapi tidak boleh mengarang keadaan alumni dari hasil pencarian internet.

Alur yang diinginkan:

1. Impor daftar lulusan resmi sekolah dengan ID internal yang stabil, tahun lulus, dan jurusan. Jangan mencocokkan orang hanya berdasarkan nama.
2. Kirim tautan pembaruan status yang singkat dan nyaman dibuka di HP melalui kanal yang disetujui sekolah.
3. Alumni memilih status: bekerja, kuliah, berwirausaha, kombinasi beberapa kegiatan, menyatakan belum bekerja dan belum kuliah, atau belum diketahui.
4. Alumni dapat menambahkan perusahaan, posisi, kampus, program studi, serta tautan profil jika bersedia.
5. Jika ada sumber eksternal yang diizinkan dan tersedia, sistem dapat mengusulkan kandidat informasi. Kandidat diberi label belum terverifikasi.
6. Alumni atau petugas berwenang mengonfirmasi informasi sebelum statusnya menjadi terverifikasi.
7. Sistem menyimpan sumber, waktu pembaruan, pihak yang memverifikasi, serta riwayat perubahan.
8. Humanis menerima statistik agregat, bukan seluruh data pribadi alumni.

Jangan melakukan scraping LinkedIn, mengasumsikan akses API LinkedIn tersedia, atau menyimpulkan alumni menganggur karena tidak ditemukan di internet. Penggunaan profil eksternal harus sesuai izin, batas akses sumber, dan kebijakan data sekolah.

Untuk kesesuaian jurusan, gunakan kategori "sesuai", "cukup terkait", "tidak sesuai", dan "belum dapat dinilai". Buat alasan penilaiannya dapat dilihat dan dikoreksi petugas. AI, jika memang digunakan, hanya membantu mengusulkan kategori. AI tidak menetapkan fakta akhir.

Dashboard minimal menjelaskan jumlah alumni per angkatan dan jurusan, jumlah yang statusnya terverifikasi, distribusi kegiatan, status yang belum diketahui, serta kesesuaian jurusan. Setiap persentase wajib menyebut pembaginya. Jangan mencampur alumni yang belum merespons dengan alumni yang sudah menyatakan belum bekerja atau kuliah.

Mulai dari irisan yang dapat diuji: impor data sintetis, formulir singkat, verifikasi status, dan dashboard agregat. Otomatisasi pengingat serta bantuan analisis ditambahkan setelah alur dasar benar.

## P3: SENTRA DAN KEUANGAN SISWA

Pertahankan kode surat keluar dan laporan TU yang sudah ada. Untuk pengembangan berikutnya, dahulukan keuangan siswa sebelum memperluas surat masuk, disposisi, dan arsip.

Fokus awal:

- Tagihan SPP.
- Biaya tahunan.
- Biaya SPMB setelah tanggung jawab SPMB dan TU dipastikan.
- Pembayaran per siswa.
- Pembayaran sebagian.
- Pembayaran yang menunggu verifikasi.
- Koreksi dan pembatalan dengan riwayat.
- Total tagihan, total pembayaran sah, dan sisa tagihan.
- Laporan bulanan dan semester.
- Ringkasan keuangan untuk Humanis.

Jangan menganggap bukti pembayaran yang diunggah berarti uang sudah diterima. Pembayaran baru mengurangi sisa tagihan setelah diverifikasi sesuai aturan sekolah. Periksa hubungan dengan aplikasi SPMB yang sudah ada agar satu transaksi tidak dicatat sebagai pembayaran sah dua kali.

Gunakan tipe nominal yang aman untuk uang. Simpan transaksi dan koreksi secara dapat ditelusuri. Bedakan:

- Pembayaran yang diterima dalam bulan tertentu.
- Pelunasan untuk tagihan dengan periode tertentu.

Jangan mencampur keduanya dalam satu persentase. Definisi setiap angka pada laporan harus ditulis di dokumen dan terlihat jelas di UI. Jika total tagihan nol, tampilkan kondisi yang tepat tanpa pembagian dengan nol.

Mulai dari skema dan alur memakai data sintetis. Nominal resmi, potongan, denda, aturan tunggakan, petugas verifikasi, dan sumber utama pembayaran SPMB tetap ditandai menunggu keputusan sekolah jika belum ada bukti.

## PEMBARUAN DOKUMEN .MD WAJIB

Jangan membuat satu dokumen baru yang mengulang isi seluruh dokumen lama. Perbarui dokumen yang sudah ada dan pastikan semuanya saling cocok.

Di repository Humanis, periksa dan selaraskan minimal:

- README.md
- prd.md
- scope-alignment.md
- architecture.md
- delivery-plan.md
- api-contract.md
- database-design.md
- rbac-matrix.md
- security.md
- test-plan.md

Di repository smktiaranusaappsV2, periksa dan selaraskan minimal:

- README.md
- prd.md
- architecture.md
- delivery-plan.md
- api-contract.md
- database-design.md
- rbac-matrix.md
- security.md
- test-plan.md
- migration/inventory.md
- migration/parity.md
- migration/schema.dbml
- sentra-tu/README.md jika memang tersedia

Jika sebuah file tidak ada, jangan berpura-pura sudah membacanya. Buat file baru hanya jika benar-benar dibutuhkan.

Isi dokumen harus konsisten dalam hal:

1. Urutan prioritas: Humanis, Tracer Study, keuangan SENTRA.
2. Pemilik data dan transaksi pada setiap aplikasi.
3. Status nyata: sudah ada, sedang dibangun, simulasi, atau belum ada.
4. Perbedaan sesi Humanis saat ini dengan SSO lintas website yang dituju.
5. Alur laporan dan keputusan dua arah.
6. Alur Tracer Study beserta sumber, verifikasi, dan status belum diketahui.
7. Rumus serta definisi laporan keuangan.
8. Matriks role dan izin tindakan yang sudah dipastikan versus yang belum disetujui.
9. Tahapan migrasi, pengujian lokal, cutover, dan rollback.
10. Kebutuhan yang masih harus diputuskan pihak sekolah.

Jika proposal atau SRS bertentangan dengan kebutuhan terbaru, catat bagian yang berbeda dan keputusan produk terbaru pada scope-alignment.md. Jangan diam-diam menulis seolah seluruh perubahan sudah disahkan sekolah.

Perbaiki README V2 jika masih menyebut source Epoint, Presta, Riasec, SPMB, atau Eraport belum masuk, padahal foldernya sudah ada di branch yang diperiksa. Tetap bedakan "source sudah ada" dari "migrasi dan SSO sudah selesai".

Dokumentasi harus ditulis seperti dokumen kerja tim: kalimat jelas, ringkas, konkret, tanpa klaim berlebihan, tanpa mengulang paragraf yang sama di banyak file.

## CARA KERJA

Kerjakan secara berurutan dan terus maju:

Langkah 1. Periksa kedua repository yang tersedia: status Git, branch, perubahan lokal, struktur, implementasi, tes, dan dokumen. Audit secara singkat dan terarah. Jangan menghabiskan seluruh sesi hanya untuk menulis audit.

Langkah 2. Buat daftar ketidaksesuaian antara kode, dokumen, dan prioritas terbaru. Pisahkan fakta, rencana, serta keputusan sekolah yang belum tersedia.

Langkah 3. Perbarui .md yang terdampak agar tim memiliki arah yang sama. Sertakan status nyata setiap fitur dan urutan pekerjaan yang bisa diambil developer pemula.

Langkah 4. Implementasikan satu irisan fitur tertinggi yang dapat benar-benar diuji di lingkungan yang tersedia. Jangan berhenti setelah menulis rencana bila pekerjaan kode yang jelas masih bisa dilakukan.

Langkah 5. Jalankan pengujian yang relevan. Uji akses tanpa izin, input salah, versi laporan lama, kiriman berulang, pembayaran sebagian, transaksi ganda, alumni dengan nama sama, dan status alumni belum diketahui sesuai fitur yang dikerjakan. Jalankan typecheck, lint, dan build bila lingkungan memungkinkan. Laporkan perintah dan hasil sebenarnya.

Langkah 6. Tinjau kembali dokumen setelah implementasi. Jika status fitur berubah karena kode baru, perbarui statusnya. Pastikan README tidak menjanjikan fitur yang belum berjalan.

Langkah 7. Laporkan hasil secara singkat: apa yang berubah di masing-masing repo, file penting, tes yang lulus atau gagal, batas yang masih ada, dan pekerjaan berikutnya. Jangan membuat laporan audit yang sama berulang kali.

Jika satu repo belum tersedia, lanjutkan pekerjaan yang sah di repo yang ada. Tulis kontrak atau kebutuhan repo satunya secara jelas tanpa mengklaim kedua sistem sudah terintegrasi.

## ATURAN TEKNIS DAN KEAMANAN

- Pertahankan fitur dan desain lama selama migrasi kecuali ada perubahan yang memang diperlukan.
- Jangan menonaktifkan login PHP lama pada server hanya berdasarkan redirect UI. Backend tetap harus menolak akses tanpa sesi dan izin yang sah.
- Jangan mengubah production database atau melakukan deploy untuk membuktikan alur. Jalankan Humanis, IdP lokal, aplikasi bidang, dan database pengembangan secara lokal bila memungkinkan.
- Jangan membuat IdP sendiri atau menyamakan token internal Humanis dengan token OIDC.
- Jangan membaca atau menampilkan nilai secret lama dalam laporan. Riwayat repo lama pernah memiliki kendala push protection, jadi jangan mendorong ulang riwayat tersebut sebagai jalan pintas.
- Jangan commit .env, token, credentials, dump database, data siswa atau alumni asli, unggahan, node_modules, atau vendor.
- Gunakan data sintetis dan database pengembangan khusus.
- Periksa otorisasi di backend, bukan hanya menyembunyikan tombol.
- Pastikan tindakan penting memiliki audit trail.
- Jangan menggunakan penyimpanan in-memory sebagai penyelesaian produksi.
- Gunakan Ponytail untuk pekerjaan UI jika skill tersebut benar-benar tersedia. Ikuti design system yang sudah ada. Jangan mengubah seluruh tampilan hanya karena mengerjakan integrasi.
- Jangan menambah animasi, layanan, framework, atau infrastruktur yang belum dibutuhkan oleh irisan fitur yang sedang dikerjakan.
- Jangan menghapus atau me-reset perubahan lokal orang lain.
- Jangan melakukan force push, deployment produksi, atau migrasi data produksi.
- Jangan mengklaim tes berhasil jika perintahnya belum berjalan atau gagal karena lingkungan.

## OUTPUT YANG SAYA HARAPKAN

1. Ringkasan kondisi awal kedua repo, maksimal beberapa paragraf.
2. Daftar keputusan teknis yang diambil berdasarkan kode yang ditemukan.
3. .md yang sudah diselaraskan dengan tiga prioritas terbaru.
4. Implementasi satu irisan nyata yang bisa diuji, bukan hanya mock di UI.
5. Hasil tes dengan perintah dan status sebenarnya.
6. Daftar task berikutnya untuk developer lain, masing-masing dengan repo, folder, tujuan, dan kriteria selesai.
7. Daftar singkat keputusan sekolah yang masih diperlukan.

Mulai sekarang dari pemeriksaan repository yang tersedia, lalu lanjutkan pembaruan dokumen dan implementasi. Jangan berhenti pada audit, jangan mengulang rencana tanpa perubahan nyata, dan jangan mengubah urutan prioritas sekolah.