import { createPrismaClient } from '../src/infrastructure/persistence/prisma';
import { ScryptPasswordHasher } from '../src/infrastructure/auth/scrypt-password-hasher';
import { DEMO_SSO_PASSWORD } from '../src/infrastructure/auth/in-memory-identity-repository';

/**
 * Seeder pengembangan sintetis untuk skema `humanis`.
 * Diblokir total pada NODE_ENV=production agar data demo tidak pernah menyentuh produksi.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seeder sintetis dilarang dijalankan pada NODE_ENV=production.');
  }

  const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL atau DIRECT_URL wajib disetel untuk menjalankan seed.');
  }

  const prisma = createPrismaClient(databaseUrl);
  const hasher = new ScryptPasswordHasher();
  const demoPasswordHash = hasher.hash(DEMO_SSO_PASSWORD);

  try {
    const roles = [
      { key: 'KEPALA_SEKOLAH', label: 'Kepala Sekolah' },
      { key: 'ADMIN_IT', label: 'Administrator' },
      { key: 'BK', label: 'Bimbingan dan Konseling' },
      { key: 'GURU', label: 'Guru' },
      { key: 'TATA_USAHA', label: 'Tata Usaha' },
      { key: 'SISWA', label: 'Siswa' },
    ];

    for (const role of roles) {
      await prisma.role.upsert({
        where: { key: role.key },
        update: { label: role.label },
        create: role,
      });
    }

    const roleRows = await prisma.role.findMany();
    const roleIdByKey = new Map(roleRows.map((r) => [r.key, r.id]));

    const demoUsers = [
      {
        id: '10000000-0000-4000-8000-000000000001',
        nip: '9000000000000001',
        nisn: null,
        displayName: 'Demo Kepala Sekolah',
        email: 'kepsek.demo@example.sch.id',
        phone: '(021) 0000-0001 (Data Demo)',
        positionTitle: 'Kepala Sekolah',
        roles: ['KEPALA_SEKOLAH'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000001',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        nip: '9000000000000002',
        nisn: null,
        displayName: 'Demo Admin',
        email: 'admin.demo@example.sch.id',
        phone: '(021) 0000-0002 (Data Demo)',
        positionTitle: 'Administrator Sistem',
        roles: ['ADMIN_IT'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000002',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        nip: '9000000000000003',
        nisn: null,
        displayName: 'Demo Guru BK',
        email: 'bk.demo@example.sch.id',
        phone: '(021) 0000-0003 (Data Demo)',
        positionTitle: 'Koordinator BK',
        roles: ['BK'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000003',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000004',
        nip: '9000000000000004',
        nisn: null,
        displayName: 'Demo Guru',
        email: 'guru.demo@example.sch.id',
        phone: '(021) 0000-0004 (Data Demo)',
        positionTitle: 'Guru Mata Pelajaran',
        roles: ['GURU'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000004',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000005',
        nip: '9000000000000005',
        nisn: null,
        displayName: 'Demo Petugas Tata Usaha',
        email: 'tu.demo@example.sch.id',
        phone: '(021) 0000-0005 (Data Demo)',
        positionTitle: 'Staf Tata Usaha',
        roles: ['TATA_USAHA'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000005',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000006',
        nip: '9000000000000006',
        nisn: null,
        displayName: 'Demo Pemeriksa Tata Usaha',
        email: 'tu-pemeriksa.demo@example.sch.id',
        phone: '(021) 0000-0006 (Data Demo)',
        positionTitle: 'Pemeriksa Tata Usaha',
        roles: ['TATA_USAHA'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'humanis:nip:9000000000000006',
        studentId: null,
        className: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000011',
        nip: null,
        nisn: '9000000001',
        displayName: 'Demo Siswa Satu',
        email: 'siswa1.demo@example.sch.id',
        phone: '0800-0000-0001 (Data Demo)',
        positionTitle: 'Siswa Aktif',
        roles: ['SISWA'],
        ssoProvider: 'INTERNAL_NISN',
        ssoSubject: 'humanis:nisn:9000000001',
        studentId: 'STU-DEMO-001',
        className: 'XI TJKT 1',
      },
      {
        id: '10000000-0000-4000-8000-000000000012',
        nip: null,
        nisn: '9000000002',
        displayName: 'Demo Siswa Dua',
        email: 'siswa2.demo@example.sch.id',
        phone: '0800-0000-0002 (Data Demo)',
        positionTitle: 'Siswa Aktif',
        roles: ['SISWA'],
        ssoProvider: 'INTERNAL_NISN',
        ssoSubject: 'humanis:nisn:9000000002',
        studentId: 'STU-DEMO-002',
        className: 'XI MPLB 1',
      },
    ];

    for (const u of demoUsers) {
      await prisma.user.upsert({
        where: { id: u.id },
        update: {
          displayName: u.displayName,
          email: u.email,
          phone: u.phone,
          positionTitle: u.positionTitle,
          passwordHash: demoPasswordHash,
          ssoProvider: u.ssoProvider,
          ssoSubject: u.ssoSubject,
          studentId: u.studentId,
          className: u.className,
          isDemo: true,
          isActive: true,
        },
        create: {
          id: u.id,
          nip: u.nip,
          nisn: u.nisn,
          displayName: u.displayName,
          email: u.email,
          phone: u.phone,
          positionTitle: u.positionTitle,
          passwordHash: demoPasswordHash,
          ssoProvider: u.ssoProvider,
          ssoSubject: u.ssoSubject,
          studentId: u.studentId,
          className: u.className,
          isDemo: true,
          isActive: true,
        },
      });

      for (const roleKey of u.roles) {
        const roleId = roleIdByKey.get(roleKey);
        if (!roleId) continue;
        await prisma.userRole.upsert({
          where: { userId_roleId: { userId: u.id, roleId } },
          update: {},
          create: { userId: u.id, roleId, grantNote: 'Synthetic dev seed' },
        });
      }
    }

    // Registered local OIDC clients (strict exact redirect URI allowlists)
    const oidcClients = [
      {
        clientId: 'sentra-tu',
        clientName: 'SENTRA Tata Usaha SMK Tiara Nusa One',
        redirectUris: ['http://localhost:3100/api/auth/callback'],
        postLogoutUris: ['http://localhost:3100', 'http://localhost:3100/'],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'tracer-study',
        clientName: 'Tracer Study SMK Tiara Nusa One',
        redirectUris: ['http://localhost:3200/api/v1/auth/callback'],
        postLogoutUris: ['http://localhost:3200', 'http://localhost:3200/'],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'epoint-app',
        clientName: 'E-Point SMK Tiara Nusa One',
        redirectUris: [
          'http://localhost:3202/api/auth/callback',
          'http://localhost:3301/api/auth/callback',
        ],
        postLogoutUris: [
          'http://localhost:3202',
          'http://localhost:3202/',
          'http://localhost:3301',
          'http://localhost:3301/',
        ],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'presta-app',
        clientName: 'Presta SMK Tiara Nusa One',
        redirectUris: ['http://localhost:3302/api/auth/callback'],
        postLogoutUris: ['http://localhost:3302', 'http://localhost:3302/'],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'riasec-app',
        clientName: 'RIASEC SMK Tiara Nusa One',
        redirectUris: [
          'http://localhost:3203/api/auth/callback',
          'http://localhost:3303/api/auth/callback',
        ],
        postLogoutUris: [
          'http://localhost:3203',
          'http://localhost:3203/',
          'http://localhost:3303',
          'http://localhost:3303/',
        ],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'eraport-app',
        clientName: 'E-Raport SMK Tiara Nusa One',
        redirectUris: ['http://localhost:3304/api/auth/callback'],
        postLogoutUris: ['http://localhost:3304', 'http://localhost:3304/'],
        allowedScopes: ['openid', 'profile'],
      },
      {
        clientId: 'spmb-app',
        clientName: 'SPMB SMK Tiara Nusa One',
        redirectUris: ['http://localhost:3305/api/auth/callback'],
        postLogoutUris: ['http://localhost:3305', 'http://localhost:3305/'],
        allowedScopes: ['openid', 'profile'],
      },
    ];

    for (const client of oidcClients) {
      await prisma.oidcClient.upsert({
        where: { clientId: client.clientId },
        update: {
          clientName: client.clientName,
          redirectUris: client.redirectUris,
          postLogoutUris: client.postLogoutUris,
          allowedScopes: client.allowedScopes,
          isActive: true,
        },
        create: client,
      });
    }

    // Seed Humanis operational periods, fields, KPIs, and school profile
    await prisma.humanisPeriod.upsert({
      where: { id: 'period-2026-ganjil' },
      update: { isActive: true },
      create: {
        id: 'period-2026-ganjil',
        academicYear: '2026/2027',
        semester: 'GANJIL',
        label: '2026/2027 Semester Ganjil',
        isActive: true,
      },
    });

    await prisma.humanisPeriod.upsert({
      where: { id: 'period-2026-genap' },
      update: {},
      create: {
        id: 'period-2026-genap',
        academicYear: '2026/2027',
        semester: 'GENAP',
        label: '2026/2027 Semester Genap',
        isActive: false,
      },
    });

    const fields = [
      { id: 'field-kur', code: 'KUR', name: 'Kurikulum' },
      { id: 'field-kes', code: 'KES', name: 'Kesiswaan' },
      { id: 'field-bk', code: 'BK', name: 'Bimbingan dan Konseling' },
      { id: 'field-tu', code: 'TU', name: 'Tata Usaha' },
      { id: 'field-srp', code: 'SRP', name: 'Sarana dan Prasarana' },
      { id: 'field-hbn', code: 'HBN', name: 'Hubungan Industri' },
    ];
    for (const f of fields) {
      await prisma.humanisField.upsert({
        where: { id: f.id },
        update: { code: f.code, name: f.name },
        create: f,
      });
    }

    await prisma.humanisKpi.upsert({
      where: { id: 'kpi-kur-1' },
      update: {},
      create: {
        id: 'kpi-kur-1',
        fieldId: 'field-kur',
        periodId: 'period-2026-ganjil',
        title: 'Ketercapaian Modul Ajar Berbasis Proyek',
        weightPercent: 30,
        targetOperator: '>=',
        targetValue: 90,
        unit: '%',
        priority: 'P1',
        frequency: 'SEMESTER',
        picUserId: '10000000-0000-4000-8000-000000000004',
        picDisplayName: 'Demo Guru',
      },
    });

    await prisma.humanisSchoolProfile.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        schoolName: 'SMK Tiara Nusa One',
        schoolType: 'Sekolah Menengah Kejuruan',
        motto: 'Harmoni, Unggul, Mulia, Akses Terbuka, Nyaman, Inklusif, Sejahtera',
        npsn: '00000000',
        globalQualityTarget: 85,
        academicYearLabel: '2026/2027',
        major1: 'Teknik Jaringan Komputer dan Telekomunikasi (TJKT)',
        major2: 'Manajemen Perkantoran dan Layanan Bisnis (MPLB)',
        principalName: 'Demo Kepala Sekolah',
        principalNrks: 'NRKS-DEMO-001',
        phone: '021-0000000',
        email: 'demo@smktiaranusa.example',
        website: 'https://smktiaranusa.sch.id',
        address: 'Jl. Situ Jatijajar No. 04, Tapos, Depok 16451',
        reportHeaderNote: 'Laporan Kinerja Internal - Data Pengembangan Sintetis',
        updatedAt: new Date(),
      },
    });

    process.stdout.write('Seed sintetis skema humanis selesai.\n');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
