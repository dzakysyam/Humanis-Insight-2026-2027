# Runbook Demo Lokal Lintas Portal — SMK Tiara Nusa One

Dokumen ini memandu presentasi dan pengujian lokal **Humanis Insight** beserta seluruh 6 portal bidang tanpa menyentuh database maupun deployment produksi.

> **Aturan keamanan:**
> - Jangan pernah mengisi `DATABASE_URL` produksi pada environment lokal saat menjalankan seed atau reset.
> - Jangan menyalin kredensial produksi, isi `.env`, atau data siswa nyata ke skrip, log, maupun presentasi.
> - Seluruh dataset demo wajib berlabel **`Data Uji`** dan hanya boleh aktif saat `NODE_ENV !== "production"`.

## 1. Prasyarat & Cek Kesehatan Database Lokal

Docker Compose pada `Humanis-Insight/docker-compose.yml` menjalankan PostgreSQL 17 lokal:

- Container: `smk-tiara-nusa-supabase-pg`
- Host / Port: `127.0.0.1:54322`
- Database: `smk_tiara_nusa_dev`
- Skema: `humanis`, `sentra`, `tracer`, `epoint`, `presta`, `riasec`, `eraport`, `spmb`

Jalankan (jika container belum aktif) dan periksa status:

```powershell
Set-Location Humanis-Insight
docker compose up -d
powershell -ExecutionPolicy Bypass -File .\scripts\demo-lokal.ps1 -Action status
```

## 2. Daftar Portal & Port Lokal

| Urutan | Portal | URL Lokal | Sumber Data Demo |
|---:|---|---|---|
| 1 | Humanis Insight (IdP SSO) | `http://localhost:3000` | Memori non-prod (`DATABASE_URL` kosong) agar `humanis.users` tidak tertimpa |
| 2 | SENTRA (Tata Usaha) | `http://localhost:3100` | PostgreSQL lokal `schema=sentra` |
| 3 | Tracer Study | `http://localhost:3200` | Memori non-prod (`TRACER_LOCAL_DEMO=1`) |
| 4 | E-Point | `http://localhost:3202` | PostgreSQL lokal `schema=epoint` |
| 5 | RIASEC | `http://localhost:3203` | Memori non-prod (`RIASEC_LOCAL_DEMO=1`) |
| 6 | PRESTA | `http://localhost:3302` | PostgreSQL lokal `schema=presta` |
| 7 | eRapor v2 | `http://localhost:3304` | Memori non-prod (`ERAPORT_LOCAL_DEMO=1`) |

## 3. Seed & Reset Dataset Sintetis (Hanya Loopback Lokal)

Sebelum menjalankan seed, skrip memverifikasi:
1. `NODE_ENV` dan `VERCEL_ENV` bukan `production`
2. Container PostgreSQL sehat (`pg_isready`)
3. Seluruh `DATABASE_URL` mengarah ke `127.0.0.1` atau `localhost`

```powershell
# Isi variabel lokal di sesi shell (lihat .env.example masing-masing aplikasi)
$env:LOCAL_EPOINT_DB_URL = "<url-lokal-schema-epoint>"
$env:LOCAL_SENTRA_DB_URL = "<url-lokal-schema-sentra>"
$env:LOCAL_PRESTA_DB_URL = "<url-lokal-schema-presta>"

# Jalankan seed (idempoten, aman diulang)
powershell -ExecutionPolicy Bypass -File .\scripts\demo-lokal.ps1 -Action seed

# Reset hanya data berawalan DEMO- / (Uji) / seed-demo (data acuan tetap utuh)
powershell -ExecutionPolicy Bypass -File .\scripts\demo-lokal.ps1 -Action reset -ConfirmReset
```

Seed/reset untuk `eraport-v2` dan `riasec-v2` berbasis Postgres (opsional jika menggunakan DB):
- `eraport-v2`: `npm run seed:uji` / `npm run seed:uji:reset`
- `riasec-v2`: `npx tsx scripts/seed-data-uji.ts` / `npx tsx scripts/seed-data-uji.ts --reset`

## 4. Urutan Menjalankan Portal Demo

Jalankan tiap service di terminal PowerShell terpisah dengan `NODE_ENV=development` dan `OIDC_ISSUER=http://localhost:3000`:

1. **Humanis Insight (`:3000`)** — kosongkan `DATABASE_URL` (`' '`), set `APP_BASE_URL`, `OIDC_ISSUER`, dan URL launcher localhost (`SENTRA_APP_URL`, `TRACER_APP_URL`, `EPOINT_APP_URL`, `RIASEC_APP_URL`, `PRESTA_APP_URL`, `ERAPORT_APP_URL`, `TRACER_STUDY_BASE_URL`).
2. **SENTRA (`:3100`)** — arahkan `DATABASE_URL` ke `schema=sentra`, set `SESSION_KEY` (64 hex karakter lokal), `OIDC_CLIENT_ID=sentra-tu`.
3. **Tracer Study (`:3200`)** — set `TRACER_LOCAL_DEMO=1`, kosongkan `DATABASE_URL`, `OIDC_CLIENT_ID=tracer-study`.
4. **E-Point (`:3202`)** — arahkan `DATABASE_URL` ke `schema=epoint`, `OIDC_CLIENT_ID=epoint-app`.
5. **RIASEC (`:3203`)** — set `RIASEC_LOCAL_DEMO=1`, kosongkan `DATABASE_URL`, `OIDC_CLIENT_ID=riasec-app`.
6. **PRESTA (`:3302`)** — arahkan `DATABASE_URL` ke `schema=presta`, `OIDC_CLIENT_ID=presta-app`.
7. **eRapor v2 (`:3304`)** — set `ERAPORT_LOCAL_DEMO=1`, kosongkan `DATABASE_URL`, `OIDC_CLIENT_ID=eraport-app`.

## 5. Akun Demo Lokal (Non-Produksi)

Password demo lokal didefinisikan pada `Humanis-Insight/backend/src/infrastructure/auth/in-memory-identity-repository.ts` (tidak disimpan di dokumen ini atau produksi).

| Role | Username / Identitas | Catatan Akses |
|---|---|---|
| `KEPALA_SEKOLAH` | `9000000000000001` | Monitoring lintas seluruh 6 bidang + Humanis (read-only pada nilai/poin) |
| `ADMIN` | `9000000000000002` | Pengaturan `/akun`, SENTRA, E-Point, PRESTA, Tracer, RIASEC (`eRapor`: `403 expected` per CR-003) |
| `BK` | `9000000000000003` | Tracer Study, RIASEC, E-Point, PRESTA, eRapor (baca tindak lanjut/bawah ambang) |
| `GURU` | `9000000000000004` | eRapor (kelas/mapel binaan), E-Point, PRESTA (wali kelas uji) |
| `TATA_USAHA` | `9000000000000005` | SENTRA Tata Usaha & Humanis (`E-Point`/`PRESTA`/`eRapor`: `403 expected`) |
| `SISWA` | `9000000001` | Humanis `/siswa`, PRESTA `/saya`, Tracer biodata sendiri, RIASEC asesmen (`eRapor`: `403 expected` per CR-003) |

## 6. Mematikan Layanan Demo

```powershell
powershell -ExecutionPolicy Bypass -File Humanis-Insight\scripts\demo-lokal.ps1 -Action down
```
