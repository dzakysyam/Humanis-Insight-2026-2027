<div align="center">

# HUMANIS INSIGHT

### Portal SSO, RBAC, dan Dashboard Monitoring SMK Tiara Nusa One

Pusat autentikasi Single Sign-On (OIDC), manajemen hak akses (RBAC), pelaporan kinerja berbasis 7 Nilai HUMANIS, dan dashboard monitoring lintas aplikasi SMK Tiara Nusa One.

[![Live Production](https://img.shields.io/badge/Production-Live-123568?style=for-the-badge&logo=vercel&logoColor=white)](https://humanis-insight-smktn.vercel.app)
[![Ecosystem](https://img.shields.io/badge/Ekosistem-7_Portal-1F5C99?style=for-the-badge)](#ekosistem-terhubung)
[![SSO](https://img.shields.io/badge/Auth-OIDC_SSO_%26_RBAC-0F766E?style=for-the-badge)](#arsitektur-sistem)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-Auto_Deploy_Main-2563EB?style=for-the-badge&logo=githubactions&logoColor=white)](#deployment-dan-cicd)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)

[Tentang](#tentang-proyek) · [Fitur Utama](#fitur-utama) · [Ekosistem](#ekosistem-terhubung) · [Arsitektur](#arsitektur-sistem) · [Pengembangan](#memulai-pengembangan) · [CI/CD](#deployment-dan-cicd) · [Keamanan](#keamanan)

</div>

---

## Tentang Proyek

**Humanis Insight** adalah portal utama dalam ekosistem aplikasi internal **SMK Tiara Nusa One**. Aplikasi ini menangani tiga fungsi utama:

1. **Identity Provider (OIDC SSO) dan RBAC:** Mengelola login pegawai (NIP) dan siswa (NISN) untuk 6 role (`KEPALA_SEKOLAH`, `ADMIN_IT`, `BK`, `GURU`, `TATA_USAHA`, `SISWA`) serta distribusi sesi ke seluruh aplikasi sekolah.
2. **Dashboard Kepala Sekolah dan Kinerja HUMANIS:** Memantau capaian KPI per bidang, kepatuhan pelaporan berkala, validasi laporan oleh Kepala Sekolah, refleksi, serta ekspor laporan ke PowerPoint (`.pptx`) dan Excel (`.csv`).
3. **Monitoring Lintas Portal:** Menarik ringkasan data dari enam aplikasi bidang (SENTRA TU, Tracer Study, E-Point, RIASEC, PRESTA, eRapor) beserta catatan arahan dan tanggapan dua arah.

---

## Fitur Utama

| Modul / Area | Kapabilitas |
| :--- | :--- |
| **Dashboard Kepala Sekolah** | Ringkasan capaian KPI, grafik capaian per bidang, status laporan KPI, kepatuhan pelaporan bidang, antrean validasi, serta ekspor PPTX dan Excel. |
| **Portal SSO dan OIDC** | Endpoint OIDC (`/.well-known/openid-configuration`, `authorize`, `token`, `userinfo`, `jwks`, `logout`) dan halaman launcher aplikasi sesuai role pengguna. |
| **Modul Kinerja HUMANIS** | Pelaporan progres KPI PIC/Guru (`25%`, `50%`, `75%`, `100%`), pemetaan 7 Nilai HUMANIS, refleksi, RTL, validasi Kepala Sekolah, serta CRUD Master Bidang, Master KPI, dan Periode Aktif. |
| **Monitoring Bidang** | Ringkasan live dan kotak masuk laporan dari SENTRA TU, Tracer Study, E-Point, PRESTA, RIASEC, dan eRapor, lengkap dengan panel feedback dua arah. |
| **Kelola User dan Akses** | Pembuatan akun SSO baru, pengaturan multi-role, aktivasi/nonaktivasi akun, reset sandi, dan matriks akses modul. |
| **Tampilan dan Performa** | Landing page ISR, skeleton loading sesuai layout halaman, dark mode, responsive desktop/tablet/mobile, serta floating bottom dock yang kompatibel di iOS Safari dan macOS WebKit. |

---

## Ekosistem Terhubung

Humanis Insight terhubung dengan 6 aplikasi bidang yang berada di repositori [`smktiaranusaappsV2`](https://github.com/dzakysyam/smktiaranusaappsV2):

| Portal | Fungsi Utama | Integrasi | Live URL |
| :--- | :--- | :---: | :---: |
| **Humanis Insight** | Pusat SSO OIDC, RBAC, Dashboard Kepala Sekolah, dan KPI | Repositori ini | [Live](https://humanis-insight-smktn.vercel.app) |
| **SENTRA TU** | Administrasi Tata Usaha, persuratan, SPP/keuangan, dan arsip | OIDC + Live Summary + Inbox | [Live](https://sentra-tu-smktn.vercel.app) |
| **Tracer Study** | Pendataan alumni, verifikasi BK, dan pelaporan lulusan | OIDC + Live Summary + Inbox | [Live](https://tracer-study-smktn.vercel.app) |
| **E-Point** | Master data siswa, poin pelanggaran, dan prestasi | OIDC + Live Summary + Inbox | [Live](https://epoint-smktn.vercel.app) |
| **RIASEC** | Asesmen minat, bakat, dan pemetaan karier Holland | OIDC + Live Summary | [Live](https://riasec-smktn.vercel.app) |
| **PRESTA** | Presensi QR siswa, rekap kehadiran, dan pengajuan izin | OIDC + Live Summary | [Live](https://presta-smktn.vercel.app) |
| **eRapor** | Nilai akademik, leger, klasemen, jadwal, dan kalender | OIDC + Live Summary | [Live](https://eraport-smktn.vercel.app) |

---

## Arsitektur Sistem

```mermaid
flowchart TB
    U["Pengguna Sekolah<br/>(Kepsek · Admin IT · Guru · BK · TU · Siswa)"] --> HI["Humanis Insight<br/>Next.js 16 App Router + Backend Workspace"]

    HI --> DB[("PostgreSQL<br/>Prisma 7 ORM")]
    HI -->|OIDC SSO + JWKS RS256| SAT["6 Portal Bidang<br/>SENTRA · Tracer · E-Point · RIASEC · PRESTA · eRapor"]
    SAT -.->|Live Summary · Compliance · Feedback| HI
```

### Struktur Backend (`backend/`)
- `domain/`: Entitas inti, definisi role (`RoleKey`), matriks akses modul (`MODULE_ACCESS_MATRIX`), dan aturan nilai HUMANIS.
- `application/`: Use case untuk autentikasi, pelaporan KPI, kepatuhan bidang, persetujuan, dan periode pelaporan.
- `infrastructure/`: Persistensi PostgreSQL via Prisma 7, penyimpanan in-memory untuk mode lokal, penandatanganan JWT/OIDC, dan manajemen sesi.
- `interface/`: Adapter controller dan DTO untuk route handler Next.js.

---

## Technology Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons |
| **Backend dan Database** | Node.js `>= 20.19`, Prisma 7, PostgreSQL (Neon / Supabase), OIDC / JWT (`jose`) |
| **Pengujian dan Lint** | Vitest, ESLint 9, Prettier, TypeScript |
| **Deployment dan CI/CD** | Vercel Production dan GitHub Actions |

---

## Struktur Proyek

```text
.
├── .github/workflows/
│   └── deploy-prod.yml       # Auto-deploy ke Vercel saat push ke branch main
├── backend/
│   ├── prisma/schema.prisma  # Skema database PostgreSQL (Prisma 7)
│   ├── src/                  # Lapisan domain, application, infrastructure, interface
│   └── tests/                # Tes unit dan integrasi (SSO, RBAC, arsitektur, alur Humanis)
├── frontend/
│   ├── src/app/              # Halaman App Router (landing, auth, dashboard, modul, API v1, OIDC)
│   ├── src/components/       # Komponen UI (layout, dashboard, humanis, integrations, skeletons)
│   ├── src/lib/              # Navigasi per role, launcher SSO, helper sesi server
│   └── tests/                # Pengujian navigasi dan launcher per role
└── package.json              # npm workspaces (frontend dan backend)
```

---

## Memulai Pengembangan

### Prasyarat
- **Node.js** `>= 20.19.0`
- **npm** (bawaan Node.js)

### Langkah Menjalankan Lokal

```bash
# 1. Install seluruh dependensi workspace
npm install

# 2. Generate Prisma Client (wajib setelah install atau ubah schema)
npm run prisma:generate

# 3. Salin template environment (opsional untuk mode lokal)
cp .env.example .env

# 4. Jalankan server pengembangan di http://localhost:3000
npm run dev
```

Jika `DATABASE_URL` tidak diisi saat pengembangan lokal, aplikasi otomatis menggunakan penyimpanan in-memory (Mode Demo) sehingga perubahan data akan kembali ke data awal saat server dimulai ulang.

### Perintah Workspace

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js (`http://localhost:3000`) |
| `npm run build` | Build produksi Next.js (`frontend`) |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run prisma:validate` | Validasi skema Prisma (`backend`) |
| `npm run prisma:generate` | Generate Prisma Client (`backend`) |
| `npm run lint` | Pemeriksaan ESLint seluruh workspace |
| `npm run typecheck` | Pemeriksaan TypeScript pada `backend` dan `frontend` |
| `npm run test` | Menjalankan seluruh tes unit dan integrasi (Vitest) |
| `npm run format:check` | Pemeriksaan format Prettier |
| `npm run verify` | Menjalankan `format:check`, `lint`, `typecheck`, `test`, dan `build` |

---

## Deployment dan CI/CD

Repositori ini dilengkapi workflow GitHub Actions ([`.github/workflows/deploy-prod.yml`](.github/workflows/deploy-prod.yml)) untuk deploy otomatis ke proyek **`humanis-insight-smktn`** di Vercel:

- Setiap `git push` atau merge PR ke branch `main` (selain perubahan file `.md` dan folder `docs/`) otomatis menjalankan build dan deploy produksi.
- Deploy manual dapat dijalankan melalui tab **Actions > Auto Deploy Production to Vercel > Run workflow**.
- Workflow membutuhkan secret `VERCEL_TOKEN` pada pengaturan GitHub Actions.

---

## Keamanan

- **Sesi dan Autentikasi:** Cookie `HttpOnly` bertanda tangan HMAC-SHA256, rate limiting login, audit log, dan pemaksaan ganti sandi awal (`mustChangePassword`).
- **Otorisasi Server-Side:** Seluruh halaman dan endpoint `/api/v1/*` memeriksa sesi serta matriks RBAC di server, termasuk pembatasan akun **Siswa** agar hanya dapat mengakses data miliknya sendiri.
- **Integrasi Antar-Portal:** Token OIDC dan token layanan ditandatangani menggunakan kunci asimetris RS256 dengan endpoint JWKS publik.
- **Kredensial:** Jangan pernah meng-commit file `.env`, dump SQL, private key, atau token API ke dalam repositori.
