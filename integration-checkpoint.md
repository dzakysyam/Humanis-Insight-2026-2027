# Checkpoint Integrasi Lintas Aplikasi (Humanis Insight)

Tanggal pembaruan: 30 November 2026
Branch kerja: `feat/sso-supabase-integration`

## 1. Pekerjaan yang Sudah Diselesaikan dan Terverifikasi

### Terverifikasi Live Terhadap Kedua Aplikasi Berjalan + PostgreSQL 17 Lokal
- **OIDC SSO Lintas Aplikasi (`Humanis :3000` <-> `SENTRA :3100`)**:
  - `Humanis-Insight` menyediakan endpoint OIDC standar (`/.well-known/openid-configuration`, `/api/oidc/jwks`, `/api/oidc/authorize`, `/api/oidc/token`, `/api/oidc/userinfo`, `/api/oidc/logout`) dengan Authorization Code + PKCE (`S256`), verifikasi `state` dan `nonce`, penandatanganan RS256, serta daftar client & `redirect_uri` yang diizinkan.
  - Sesi aktif `Humanis` melakukan SSO senyap ke `SENTRA` tanpa meminta kata sandi kedua, mengembalikan pengguna ke path internal (`returnTo`), menolak role yang tidak berwenang (`GURU` ditolak `403` oleh `SENTRA`), mencabut sesi pada kedua sistem saat logout terkoordinasi, dan langsung menonaktifkan akses saat akun dimatikan.
- **Pelaporan Lintas Aplikasi Berversi dan Tahan Kegagalan (`SENTRA` <-> `Humanis`)**:
  - Skema PostgreSQL terpisah di container lokal `smk-tiara-nusa-supabase-pg` (`postgres:17-alpine`, port `54322`): skema `humanis` (24 tabel Prisma + migrasi `20261129055730_init_humanis_sso_and_inbox`, `FORCE ROW LEVEL SECURITY` untuk peran Data API `anon`/`authenticated`, peran backend least-privilege `humanis_app`).
  - `POST /api/v1/integrations/reports` memverifikasi RS256 `service+jwt` (`typ: service+jwt`, `scope: reports:submit`), `Idempotency-Key`, dan keunikan `(sourceSystem, sourceReportId, version)`: replay identik mengembalikan `200`, konflik isi atau versi usang ditolak `409`, tanpa token ditolak `401`.
  - UI Kotak Masuk Laporan Bidang pada `/laporan` menampilkan `sourceSystem`, `sourceReportId`, `period`, `version`, `status`, `syncState`, dan tombol pemulihan `Konfirmasi ulang` memakai `decisionId` yang sama.
  - `POST /api/v1/integrations/reports/decisions` khusus `KEPALA_SEKOLAH` (`ADMIN` ditolak `403`): mencatat intent `PENDING` terlebih dahulu, mengirim keputusan ke `SENTRA` dengan bounded retry + exponential backoff + jitter, dan hanya mengubah status laporan di Humanis menjadi `DISETUJUI` atau `PERLU_REVISI` setelah `SENTRA` mengembalikan konfirmasi receipt yang cocok.
  - Terverifikasi live: alur `Surat -> Laporan v1 -> Outbox Flush -> Minta Revisi -> Laporan v2 -> Setujui -> Konfirmasi`, pemulihan timeout setelah `SENTRA` lebih dulu menyimpan keputusan (`decisionId` sama), dan pemeriksaan SSR HTML `/laporan`.

### Terverifikasi Melalui Unit / Mock Test (Tanpa DB Terkelola atau Mock Fetcher)
- `backend/tests/http/oidc-and-integration.test.ts`: menguji alur PKCE, replay kode ditolak `400`, rate limiting akun terpisah dari IP (skenario NAT sekolah), CSRF logout (`403`), retry `503` terbatas dengan `fetcher` tiruan, transisi `NEEDS_RECONCILIATION` saat timeout setelah penerima commit, pemulihan dengan `decisionId` sama, dan verifikasi audit log bebas token/kata sandi.
- Seluruh suite Vitest `Humanis-Insight`: 13 file test backend (86 test) + 1 file test frontend (3 test) = 89/89 lulus; `typecheck`, `lint`, dan `next build` lulus.

### Diblokir oleh Konfigurasi Eksternal
- **Proyek Supabase Cloud Dev / Staging**: belum tersedia akses akun/project Supabase terkelola (`organization`, `project_ref`, `SUPABASE_URL`, `SUPABASE_AUTH_*`), sehingga verifikasi DB & RLS baru dijalankan di container lokal PostgreSQL 17 + skrip `infra/supabase/rls-and-storage.sql`, dan bucket Storage privat (`humanis-evidence`, `sentra-receipts`, `spmb-documents`, `eraport-signatures`) baru disiapkan sebagai migrasi SQL.

## 2. Masalah Tersisa dan Artefak yang Dikecualikan

- `Humanis-Insight/review-pr.diff` tetap dibiarkan untracked di mesin lokal dan tidak ikut di-commit.
- Penyegaran otomatis ringkasan laporan revisi v2 di `SENTRA` (sebelum diajukan ulang) dan background worker otomatis untuk outbox `SENTRA` belum ditambahkan (saat ini pemicuan lewat tombol `Kirim ke Humanis` di `/laporan`).
- Beberapa repositori `Humanis-Insight` lain (seperti `HumanisService` pada mode tertentu) masih perlu diuji penuh dengan `DATABASE_URL` aktif setelah proyek Supabase target dipilih.

## 3. Daftar Variabel Environment Wajib (Tanpa Nilai Rahasia)

- `NODE_ENV` (`development` / `production`)
- `APP_BASE_URL` (mis. `http://localhost:3000`)
- `SESSION_SECRET` (minimal 32 karakter acak)
- `SESSION_TTL_SECONDS` (default `28800`)
- `DATABASE_URL` (koneksi runtime role `humanis_app` / pooler dengan `?schema=humanis`)
- `DIRECT_URL` (koneksi langsung untuk migrasi Prisma saja)
- `PG_POOL_MAX` (default `10`)
- `OIDC_ISSUER` (mis. `http://localhost:3000`)
- `OIDC_PRIVATE_KEY_PEM` (wajib pada `production`, kunci privat RSA PKCS8 untuk RS256 OIDC & `service+jwt`)
- `SERVICE_AUDIENCE` (mis. `smk-tiara-nusa-services`)
- `SENTRA_APP_URL` (mis. `http://localhost:3100/dashboard`)
- `SENTRA_DECISION_CALLBACK_URL` (mis. `http://localhost:3100/api/integration/decisions`)
- `TRACER_STUDY_API_URL` (mis. `http://localhost:3200`)
- `TRUST_PROXY`, `LOGIN_RATE_LIMIT_ACCOUNT_MAX`, `LOGIN_RATE_LIMIT_IP_MAX`, `LOGIN_RATE_LIMIT_WINDOW_SECONDS`

## 4. Perintah Menjalankan dan Memverifikasi Integrasi Lokal

1. Jalankan database PostgreSQL 17 lokal:
   `docker compose -f Humanis-Insight/docker-compose.yml up -d --wait`
2. Migrasi dan seed skema `humanis`:
   `cd Humanis-Insight/backend && npx prisma migrate deploy && npx tsx prisma/seed.ts`
3. Verifikasi build dan tes `Humanis-Insight`:
   `cd Humanis-Insight && npm run typecheck && npm run lint && npm run test && npm run build`
4. Jalankan uji E2E live dua aplikasi (`Humanis :3000` + `SENTRA :3100`):
   Jalankan kedua server dev dengan env terkonfigurasi lalu eksekusi `node Humanis-Insight/scripts/verify-cross-app-e2e.mjs`.

## 5. Tahap Ditunda (Deferred) dan Tugas Berikutnya

Tahap berikut sengaja **ditunda** sesuai pembaruan scope:
- Hardening keamanan dan rate-limiting menyeluruh lintas semua endpoint
- Migrasi aplikasi legacy (`epoint`, `presta`, `riasec`, `eraport`, `spmb`)
- Audit infrastruktur dan performa penuh
- Redesain UI tambahan
- Deployment produksi

**Tugas berikutnya yang tepat untuk sesi selanjutnya:**
Menyiapkan proyek Supabase Development terkelola (atau staging sekolah), menerapkan `infra/supabase/rls-and-storage.sql` beserta migrasi Prisma `humanis` dan `sentra`, serta memverifikasi upload bukti/kwitansi privat melalui signed URL sebelum melanjutkan ke tahap hardening keamanan dan migrasi aplikasi bidang berikutnya.
