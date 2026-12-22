<#
.SYNOPSIS
  Utilitas demo lokal SMK Tiara Nusa One (Humanis Insight + 6 portal bidang).

.DESCRIPTION
  Memeriksa kesehatan PostgreSQL lokal (Docker), memverifikasi target database
  hanya berada di loopback (127.0.0.1 / localhost), mencegah eksekusi pada
  NODE_ENV=production atau VERCEL_ENV=production, serta menampilkan urutan
  menjalankan, mereset data uji, dan mematikan layanan lokal.

  Tidak ada password, token, atau secret yang disimpan di skrip ini.

.EXAMPLE
  .\scripts\demo-lokal.ps1 -Action status
  .\scripts\demo-lokal.ps1 -Action seed
  .\scripts\demo-lokal.ps1 -Action reset -ConfirmReset
  .\scripts\demo-lokal.ps1 -Action down
#>
param(
  [ValidateSet('status', 'seed', 'reset', 'up', 'down')]
  [string]$Action = 'status',
  [switch]$ConfirmReset,
  [string]$PgContainer = 'smk-tiara-nusa-supabase-pg',
  [string]$PgDatabase = 'smk_tiara_nusa_dev'
)

$ErrorActionPreference = 'Stop'

$HumanisRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$WorkspaceRoot = Split-Path -Parent $HumanisRoot
$AppsRoot = Join-Path $WorkspaceRoot 'smktiaranusaapps'

if ($env:NODE_ENV -eq 'production' -or $env:VERCEL_ENV -eq 'production') {
  throw 'Skrip demo lokal DILARANG dijalankan saat NODE_ENV=production atau VERCEL_ENV=production.'
}

$Portals = @(
  @{ Order = 1; Name = 'Humanis Insight (IdP SSO)'; Port = 3000; Url = 'http://localhost:3000'; Mode = 'Memori non-prod (DATABASE_URL kosong)'; Dir = (Join-Path $HumanisRoot 'frontend') },
  @{ Order = 2; Name = 'SENTRA (Tata Usaha)';       Port = 3100; Url = 'http://localhost:3100'; Mode = 'PostgreSQL lokal (schema=sentra)';     Dir = (Join-Path $AppsRoot 'sentra-tu') },
  @{ Order = 3; Name = 'Tracer Study';              Port = 3200; Url = 'http://localhost:3200'; Mode = 'Memori non-prod (TRACER_LOCAL_DEMO=1)'; Dir = (Join-Path $AppsRoot 'tracer-study') },
  @{ Order = 4; Name = 'E-Point';                   Port = 3202; Url = 'http://localhost:3202'; Mode = 'PostgreSQL lokal (schema=epoint)';     Dir = (Join-Path $AppsRoot 'epoint-v2') },
  @{ Order = 5; Name = 'RIASEC';                    Port = 3203; Url = 'http://localhost:3203'; Mode = 'Memori non-prod (RIASEC_LOCAL_DEMO=1)'; Dir = (Join-Path $AppsRoot 'riasec-v2') },
  @{ Order = 6; Name = 'PRESTA';                    Port = 3302; Url = 'http://localhost:3302'; Mode = 'PostgreSQL lokal (schema=presta)';     Dir = (Join-Path $AppsRoot 'presta-v2') },
  @{ Order = 7; Name = 'eRapor v2';                 Port = 3304; Url = 'http://localhost:3304'; Mode = 'Memori non-prod (ERAPORT_LOCAL_DEMO=1)'; Dir = (Join-Path $AppsRoot 'eraport-v2') }
)

function Get-DbUrlFromEnvOrFile {
  param([string]$EnvVarName, [string]$AppDir)
  $fromEnv = [Environment]::GetEnvironmentVariable($EnvVarName)
  if ($fromEnv -and $fromEnv.Trim()) { return $fromEnv.Trim() }
  foreach ($file in @('.env.local', '.env')) {
    $path = Join-Path $AppDir $file
    if (-not (Test-Path $path)) { continue }
    $line = Get-Content $path | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
    if ($line) {
      $val = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
      if ($val) { return $val }
    }
  }
  return $null
}

function Assert-LocalDatabaseUrl {
  param([string]$Label, [string]$Url)
  if (-not $Url) {
    throw "${Label}: DATABASE_URL tidak ditemukan. Set environment variable yang sesuai atau isi .env lokal dengan database loopback."
  }
  $uri = [Uri]$Url
  if ($uri.Host -notin @('127.0.0.1', 'localhost', '::1')) {
    throw "${Label}: Ditolak! Target database bukan loopback ($($uri.Host)). Skrip ini hanya boleh menyentuh database lokal."
  }
  $schema = ''
  if ($uri.Query -match 'schema=([^&]+)') { $schema = $Matches[1] }
  Write-Host ("  [{0}] host={1}:{2} db={3} schema={4}" -f $Label, $uri.Host, $uri.Port, $uri.AbsolutePath.TrimStart('/'), $schema) -ForegroundColor Cyan
  return $Url
}

function Test-LocalPostgresHealth {
  $docker = Get-Command docker -ErrorAction SilentlyContinue
  if (-not $docker) {
    Write-Host '  PostgreSQL check: docker CLI tidak ditemukan.' -ForegroundColor Yellow
    return $false
  }
  $out = & docker exec $PgContainer pg_isready -U postgres -d $PgDatabase 2>&1
  if ($LASTEXITCODE -eq 0) {
    Write-Host "  PostgreSQL Docker ($PgContainer): SEHAT ($out)" -ForegroundColor Green
    return $true
  }
  Write-Host "  PostgreSQL Docker ($PgContainer): TIDAK SIAP ($out)" -ForegroundColor Red
  return $false
}

function Show-PortalTable {
  Write-Host ''
  Write-Host 'Urutan & URL portal lokal (NODE_ENV=development):' -ForegroundColor White
  foreach ($p in $Portals) {
    $listening = [bool](Get-NetTCPConnection -State Listen -LocalPort $p.Port -ErrorAction SilentlyContinue)
    $state = if ($listening) { 'AKTIF' } else { 'MATI ' }
    Write-Host ("  {0}. [{1}] {2,-26} {3}  ({4})" -f $p.Order, $state, $p.Name, $p.Url, $p.Mode)
  }
}

Write-Host '=== Demo Lokal SMK Tiara Nusa One ===' -ForegroundColor White
Write-Host ("Environment : {0}" -f ($(if ($env:NODE_ENV) { $env:NODE_ENV } else { 'development (default skrip)' })))
Write-Host ("Action      : {0}" -f $Action)

switch ($Action) {
  'status' {
    $null = Test-LocalPostgresHealth
    Show-PortalTable
    Write-Host ''
    Write-Host 'Catatan: Humanis lokal memakai mode memori (tanpa DATABASE_URL) agar tabel humanis.users lokal tidak ditimpa.' -ForegroundColor DarkGray
  }

  'seed' {
    if (-not (Test-LocalPostgresHealth)) {
      throw "Database lokal belum sehat. Jalankan: docker compose -f `"$HumanisRoot\docker-compose.yml`" up -d"
    }
    Write-Host ''
    Write-Host 'Memverifikasi target database loopback sebelum seed:' -ForegroundColor White
    $epUrl = Assert-LocalDatabaseUrl -Label 'epoint-v2' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_EPOINT_DB_URL' (Join-Path $AppsRoot 'epoint-v2'))
    $stUrl = Assert-LocalDatabaseUrl -Label 'sentra-tu' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_SENTRA_DB_URL' (Join-Path $AppsRoot 'sentra-tu'))
    $prUrl = Assert-LocalDatabaseUrl -Label 'presta-v2' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_PRESTA_DB_URL' (Join-Path $AppsRoot 'presta-v2'))

    $prevNode = $env:NODE_ENV
    $prevDb = $env:DATABASE_URL
    try {
      $env:NODE_ENV = 'development'

      $env:DATABASE_URL = $epUrl
      $env:EPOINT_SEED_SYNTHETIC = '1'
      Push-Location (Join-Path $AppsRoot 'epoint-v2')
      & npx tsx prisma/seed.ts
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Seed epoint-v2 gagal.' }

      $env:DATABASE_URL = $stUrl
      $env:SEED_DEMO = 'true'
      Push-Location (Join-Path $AppsRoot 'sentra-tu')
      & npx tsx prisma/seed.ts
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Seed sentra-tu gagal.' }

      $env:DATABASE_URL = $prUrl
      Push-Location (Join-Path $AppsRoot 'presta-v2')
      & npx tsx prisma/seed-demo.ts
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Seed presta-v2 gagal.' }
    } finally {
      $env:NODE_ENV = $prevNode
      $env:DATABASE_URL = $prevDb
      Remove-Item Env:EPOINT_SEED_SYNTHETIC -ErrorAction SilentlyContinue
      Remove-Item Env:SEED_DEMO -ErrorAction SilentlyContinue
    }
    Write-Host 'Seed data uji lokal selesai untuk epoint-v2, sentra-tu, dan presta-v2.' -ForegroundColor Green
  }

  'reset' {
    if (-not $ConfirmReset) {
      throw 'Tambahkan -ConfirmReset untuk menghapus data demo (hanya prefix DEMO-/uji-/seed-demo) pada database loopback lokal.'
    }
    if (-not (Test-LocalPostgresHealth)) {
      throw 'Database lokal belum sehat.'
    }
    Write-Host ''
    Write-Host 'Memverifikasi target database loopback sebelum reset:' -ForegroundColor White
    $epUrl = Assert-LocalDatabaseUrl -Label 'epoint-v2' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_EPOINT_DB_URL' (Join-Path $AppsRoot 'epoint-v2'))
    $stUrl = Assert-LocalDatabaseUrl -Label 'sentra-tu' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_SENTRA_DB_URL' (Join-Path $AppsRoot 'sentra-tu'))
    $prUrl = Assert-LocalDatabaseUrl -Label 'presta-v2' -Url (Get-DbUrlFromEnvOrFile 'LOCAL_PRESTA_DB_URL' (Join-Path $AppsRoot 'presta-v2'))

    $prevNode = $env:NODE_ENV
    $prevDb = $env:DATABASE_URL
    try {
      $env:NODE_ENV = 'development'

      $env:DATABASE_URL = $epUrl
      Push-Location (Join-Path $AppsRoot 'epoint-v2')
      & npx tsx prisma/seed.ts --reset
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Reset epoint-v2 gagal.' }

      $env:DATABASE_URL = $stUrl
      Push-Location (Join-Path $AppsRoot 'sentra-tu')
      & npx tsx prisma/seed.ts --reset
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Reset sentra-tu gagal.' }

      $env:DATABASE_URL = $prUrl
      Push-Location (Join-Path $AppsRoot 'presta-v2')
      & npx tsx prisma/seed-demo.ts --reset
      Pop-Location
      if ($LASTEXITCODE -ne 0) { throw 'Reset presta-v2 gagal.' }
    } finally {
      $env:NODE_ENV = $prevNode
      $env:DATABASE_URL = $prevDb
    }
    Write-Host 'Reset data demo lokal selesai (data non-demo tetap utuh).' -ForegroundColor Green
  }

  'up' {
    $null = Test-LocalPostgresHealth
    Show-PortalTable
    Write-Host ''
    Write-Host 'Untuk keamanan, jalankan portal di terminal terpisah sesuai RUNBOOK-DEMO-LOKAL.md' -ForegroundColor Yellow
    Write-Host 'agar environment variable tiap service (dan SESSION_KEY lokal SENTRA) terkendali eksplisit.' -ForegroundColor Yellow
    Write-Host ("Panduan lengkap: {0}" -f (Join-Path $HumanisRoot 'docs\RUNBOOK-DEMO-LOKAL.md'))
  }

  'down' {
    foreach ($p in $Portals) {
      $conns = Get-NetTCPConnection -State Listen -LocalPort $p.Port -ErrorAction SilentlyContinue
      foreach ($c in $conns) {
        if ($c.OwningProcess -gt 0) {
          Write-Host ("Menghentikan proses PID {0} pada port {1} ({2})..." -f $c.OwningProcess, $p.Port, $p.Name)
          Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
        }
      }
    }
    Write-Host 'Selesai mematikan proses pada port portal demo lokal.' -ForegroundColor Green
  }
}
