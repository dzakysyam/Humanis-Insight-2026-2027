<div align="center">

# HUMANIS INSIGHT

### Executive Monitoring, OIDC SSO Hub & Performance Management — SMK Tiara Nusa One

Pusat autentikasi Single Sign-On (OIDC), manajemen hak akses (RBAC), pemantauan kinerja berbasis 7 Nilai HUMANIS, dan dashboard eksekutif lintas portal SMK Tiara Nusa One.

[![Live Production](https://img.shields.io/badge/Production-Live-123568?style=for-the-badge&logo=vercel&logoColor=white)](https://humanis-insight-smktn.vercel.app)
[![Ecosystem](https://img.shields.io/badge/Ekosistem-7_Portal_Terintegrasi-1F5C99?style=for-the-badge)](#ekosistem-terhubung)
[![SSO](https://img.shields.io/badge/Auth-OIDC_SSO_%26_RBAC-0F766E?style=for-the-badge)](#arsitektur-sistem)
[![CI/CD](https://img.shields.io/badge/CI%2FCD-Auto_Deploy_Main-2563EB?style=for-the-badge&logo=githubactions&logoColor=white)](#deployment--cicd)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma_7-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white)

[Tentang](#tentang-proyek) · [Fitur Utama](#fitur-utama) · [Ekosistem](#ekosistem-terhubung) · [Arsitektur](#arsitektur-sistem) · [Pengembangan](#memulai-pengembangan) · [CI/CD](#deployment--cicd) · [Keamanan](#keamanan--kepatuhan)

</div>

---

## Tentang Proyek

**Humanis Insight** adalah portal inti dalam ekosistem **SMK Tiara Nusa One**. Aplikasi ini berperan ganda sebagai:

1. **Identity Provider (OIDC SSO) & Pusat RBAC** — mengelola identitas pegawai (NIP) dan siswa (NISN), otorisasi lintas 6 peran (`KEPALA_SEKOLAH`, `ADMIN_IT`, `BK`, `GURU`, `TATA_USAHA`, `SISWA`), serta distribusi sesi aman ke seluruh aplikasi bidang.
2. **Executive Dashboard & Manajemen Kinerja HUMANIS** — memantau capaian KPI seluruh bidang, kepatuhan pelaporan berkala, validasi & persetujuan Kepala Sekolah, refleksi eksekutif, serta ekspor laporan ke **PowerPoint (`.pptx`)** dan **Excel (`.csv`)**.
3. **Pusat Monitoring & Feedback Real-Time** — menarik ringkasan langsung dari enam aplikasi bidang (SENTRA TU, Tracer Study, E-Point, RIASEC, PRESTA, eRapor) beserta kanal arahan & tanggapan dua arah.

---

## Fitur Utama

| Modul / Area | Kapabilitas |
| :--- | :--- |
| **Dashboard Eksekutif Kepala Sekolah** | Ringkasan indeks capaian KPI, grafik tren per bidang, donut status laporan, panel kepatuhan bidang, antrean persetujuan, serta ekspor **PPTX** & **Excel**. |
| **Portal SSO & OIDC Provider** | Endpoint OIDC lengkap (`/.well-known/openid-configuration`, `authorize`, `token`, `userinfo`, `jwks`, `logout`) + launcher portal aplikasi sesuai hak akses peran. |
| **Manajemen Kinerja HUMANIS** | Pelaporan progres KPI PIC/Guru (`25%`/`50%`/`75%`/`100%`), pemetaan **7 Nilai HUMANIS**, refleksi, RTL, validasi Kepala Sekolah, serta CRUD Master Bidang, Master KPI, & Periode Aktif. |
| **Monitoring Bidang Real-Time** | Integrasi live summary & kotak masuk laporan dari SENTRA TU, Tracer Study, E-Point, PRESTA, RIASEC, dan eRapor + panel **Feedback & Arahan dua arah**. |
| **Kelola User & Hak Akses (RBAC)** | Manajemen akun SSO, penugasan multi-role, aktivasi/nonaktivasi akun, reset sandi, dan matriks akses modul terpusat. |
| **Performa & Pengalaman Pengguna** | ISR landing page (`< 1,2s` load), tailored skeleton loading sesuai layout aktual, dark mode, responsive desktop/tablet/mobile, serta floating bottom dock ramah iOS Safari & macOS WebKit. |

---

## Ekosistem Terhubung

Humanis Insight terhubung secara langsung dengan 6 portal operasional yang dikelola pada repositori pendamping [`smktiaranusaappsV2`](https://github.com/dzakysyam/smktiaranusaappsV2):

| Portal | Fungsi Utama | Status Integrasi | Live URL |
| :--- | :--- | :---: | :---: |
| **Humanis Insight** | Pusat SSO OIDC, RBAC, Dashboard Kepala Sekolah & KPI | **Core Hub (Repo ini)** | [Live](https://humanis-insight-smktn.vercel.app) |
| **SENTRA TU** | Administrasi Tata Usaha, persuratan, SPP/keuangan & arsip | OIDC + Live Summary + Inbox | [Live](https://sentra-tu-smktn.vercel.app) |
| **Tracer Study** | Pendataan alumni, verifikasi BK & pelaporan lulusan | OIDC + Live Summary + Inbox | [Live](https://tracer-study-smktn.vercel.app) |
| **E-Point** | Master data siswa, poin pelanggaran & prestasi | OIDC + Live Summary + Inbox | [Live](https://epoint-smktn.vercel.app) |
| **RIASEC** | Asesmen minat, bakat & pemetaan karier Holland | OIDC + Live Summary | [Live](https://riasec-smktn.vercel.app) |
| **PRESTA** | Presensi QR siswa, pemantauan kehadiran & izin | OIDC + Live Summary | [Live](https://presta-smktn.vercel.app) |
| **eRapor** | Nilai akademik, leger, klasemen, jadwal & kalender | OIDC + Live Summary | [Live](https://eraport-smktn.vercel.app) |

---

## Arsitektur Sistem

```mermaid
flowchart TB
    U["Pengguna Sekolah<br/>(Kepsek · Admin IT · Guru · BK · TU · Siswa)"] --> HI["Humanis Insight<br/>Next.js 16 App Router + Clean Architecture Backend"]

    HI --> DB[("PostgreSQL<br/>Prisma 7 ORM")]
    HI -->|OIDC SSO + JWKS RS256| SAT["6 Portal Bidang<br/>SENTRA · Tracer · E-Point · RIASEC · PRESTA · eRapor"]
    SAT -.->|Live Summary · Compliance · Feedback| HI
```

### Lapisan Backend (`backend/`)
Mengikuti prinsip **Clean Architecture**:
- `domain/` — Entitas inti, aturan peran (`RoleKey`), matriks akses modul (`MODULE_ACCESS_MATRIX`), nilai HUMANIS, dan tipe kontrak.
- `application/` — Use case bisnis (autentikasi, pelaporan KPI, compliance, persetujuan, periode pelaporan).
- `infrastructure/` — Persistensi PostgreSQL via Prisma 7, in-memory fallback untuk demo lokal, penandatanganan JWT/OIDC, dan enkripsi sesi.
- `interface/` — Adapter controller & DTO publik untuk route handler Next.js.

---

## Technology Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons |
| **Backend & ORM** | Node.js `>= 20.19`, Prisma 7, PostgreSQL (Neon / Supabase), OIDC / JWT (`jose`) |
| **Quality & Testing** | Vitest, ESLint 9, Prettier, TypeScript strict checking |
| **Deployment & CI/CD** | Vercel Production + GitHub Actions auto-deploy on `main` |

---

## Struktur Proyek

```text
.
├── .github/workflows/
│   └── deploy-prod.yml       # Auto-deploy ke Vercel saat push ke branch main
├── backend/
│   ├── prisma/schema.prisma  # Skema database PostgreSQL (Prisma 7)
│   ├── src/                  # Clean Architecture (domain / application / infrastructure / interface)
│   └── tests/                # Unit & integration test (SSO, RBAC, arsitektur, alur Humanis)
├── frontend/
│   ├── src/app/              # Halaman App Router (landing, auth, dashboard, modul, API v1 & OIDC)
│   ├── src/components/       # Komponen UI (layout, dashboard, humanis, integrations, skeletons)
│   ├── src/lib/              # Navigasi berbasis role, launcher SSO, session server helper
│   └── tests/                # Pengujian navigasi & launcher berbasis role
└── package.json              # npm workspaces (frontend + backend)
```

---

## Memulai Pengembangan

### Prasyarat
- **Node.js** `>= 20.19.0`
- **npm** (bawaan Node.js)

### Instalasi & Menjalankan Lokal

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

> **Catatan Mode Lokal:** Jika `DATABASE_URL` tidak diisi saat pengembangan lokal, aplikasi otomatis menggunakan penyimpanan in-memory (Mode Demo) agar pengembangan UI dapat langsung berjalan tanpa konfigurasi database eksternal.

### Perintah Workspace

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server pengembangan Next.js (`http://localhost:3000`) |
| `npm run build` | Build produksi Next.js (`frontend`) |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run prisma:validate` | Validasi skema Prisma (`backend`) |
| `npm run prisma:generate` | Generate Prisma Client (`backend`) |
| `npm run lint` | Pemeriksaan ESLint seluruh workspace |
| `npm run typecheck` | Pemeriksaan TypeScript pada `backend` dan `frontend` |
| `npm run test` | Menjalankan seluruh unit & integration test (Vitest) |
| `npm run format:check` | Pemeriksaan format Prettier |
| `npm run verify` | Pipeline lengkap: `format:check` → `lint` → `typecheck` → `test` → `build` |

---

## Deployment & CI/CD

Repositori ini menggunakan **GitHub Actions** ([`.github/workflows/deploy-prod.yml`](.github/workflows/deploy-prod.yml)) untuk publikasi otomatis ke proyek produksi **`humanis-insight-smktn`** di Vercel:

- Setiap **`git push`** atau **merge PR** ke branch `main` (selain perubahan dokumentasi `.md` / `docs/**`) otomatis memicu build & deploy produksi.
- Tersedia pemicu manual melalui tab **Actions → Auto Deploy Production to Vercel → Run workflow**.
- Memerlukan repository secret `VERCEL_TOKEN` pada pengaturan GitHub Actions.

---

## Keamanan & Kepatuhan

- **Sesi & Autentikasi:** Cookie `HttpOnly` bertanda tangan HMAC-SHA256, rate limiting login, audit log aktivitas, serta pemaksaan ganti sandi awal (`mustChangePassword`).
- **Otorisasi Server-Side:** Seluruh halaman dan endpoint `/api/v1/*` memverifikasi sesi dan matriks RBAC di server, termasuk isolasi penuh untuk akun **Siswa** (hanya mengakses data pribadi).
- **Integrasi Antar-Portal:** Penandatanganan token layanan & OIDC menggunakan kunci asimetris RS256 dengan endpoint JWKS publik.
- **Kerahasiaan Kredensial:** Jangan pernah meng-commit file `.env`, dump database, private key, atau token API ke dalam repositori.

---

<div align="center">
  <sub>Dikembangkan untuk ekosistem digital <strong>SMK Tiara Nusa One</strong> · Kerja sama tanpa batas</sub>
</div>
