import type { IdentityRepository, PublicAccount } from '../../application/identity/ports/identity-repository-port';
import { FieldIntegrationError } from '../../application/reporting/field-report-service';
import { MODULE_LABELS } from '../../domain/identity/module';
import { listAccessibleModules } from '../../domain/identity/module-access-matrix';
import { ROLE_LABELS, type RoleKey } from '../../domain/identity/role';
import type { ProfilePhoto } from '../../domain/identity/profile-photo';
import { SERVICE_SUBJECT_SOURCES } from '../../domain/reporting/field-compliance';
import type { FieldIntegrationInboxService } from '../reporting/field-integration-inbox';
import type { ProfilePhotoService } from './profile-photo-service';

export type StrukturSekolahMember = {
  readonly id: string;
  readonly name: string;
  readonly role: string;
  readonly team: string;
  readonly image: string;
  readonly bio: string;
  readonly tags: readonly string[];
  readonly tone: 1 | 2 | 3 | 4 | 5;
};

export type StrukturSekolahSnapshot = {
  readonly version: number;
  readonly updatedAt: string;
  readonly members: readonly StrukturSekolahMember[];
};

export type PhotoSyncResult = {
  readonly synced: boolean;
  readonly reason?: 'skipped';
  readonly photoVersion: number | null;
};

type RoleMeta = {
  readonly order: number;
  readonly tone: 1 | 2 | 3 | 4 | 5;
  readonly displayName: string;
  readonly team: string;
  readonly bio: string;
  readonly defaultTags: readonly string[];
};

const STAFF_ROLE_ORDER: readonly RoleKey[] = ['KEPALA_SEKOLAH', 'ADMIN', 'TATA_USAHA', 'BK', 'GURU'];

const ROLE_META: Readonly<Record<Exclude<RoleKey, 'SISWA'>, RoleMeta>> = {
  KEPALA_SEKOLAH: {
    order: 1,
    tone: 1,
    displayName: 'Kepala Sekolah',
    team: 'SMK Tiara Nusa · Pimpinan',
    bio: 'Memimpin tata kelola sekolah, memantau capaian lintas bidang, dan meninjau laporan kinerja.',
    defaultTags: ['Kepala Sekolah', 'Humanis Insight', 'Monitoring'],
  },
  ADMIN: {
    order: 2,
    tone: 2,
    displayName: 'Administrator Sistem',
    team: 'SMK Tiara Nusa · Pengelola Sistem',
    bio: 'Mengelola akun SSO, hak akses lintas aplikasi, dan kesiapan layanan digital sekolah.',
    defaultTags: ['Admin', 'SSO Sekolah', 'Hak Akses'],
  },
  TATA_USAHA: {
    order: 3,
    tone: 5,
    displayName: 'Tata Usaha',
    team: 'SMK Tiara Nusa · Keuangan & Administrasi',
    bio: 'Mengelola pembayaran SPP, Biaya SPMB, Biaya Tahunan, persuratan, dan laporan keuangan siswa di SENTRA.',
    defaultTags: ['Tata Usaha', 'SENTRA TU', 'Keuangan'],
  },
  BK: {
    order: 4,
    tone: 4,
    displayName: 'Bimbingan & Konseling',
    team: 'SMK Tiara Nusa · Tracer Study & BK',
    bio: 'Mendampingi siswa, mengelola Tracer Study alumni, asesmen minat bakat, dan pembinaan siswa.',
    defaultTags: ['BK', 'Tracer Study', 'E-Point'],
  },
  GURU: {
    order: 5,
    tone: 3,
    displayName: 'Guru & Pendidik',
    team: 'SMK Tiara Nusa · Pendidik & Wali Kelas',
    bio: 'Melaksanakan pembelajaran, presensi QR kelas di PRESTA, dan pelaporan capaian kinerja guru.',
    defaultTags: ['Guru', 'PRESTA', 'Humanis Insight'],
  },
};

const SEED_TEMPLATE_NAMES = new Set([
  'demo kepala sekolah',
  'demo admin',
  'demo guru bk',
  'demo guru',
  'demo petugas tata usaha',
  'demo pemeriksa tata usaha',
  'kepala sekolah',
  'kepala sekolah e-point',
  'admin e-point',
  'admin erapor',
  'admin presta',
  'admin spmb',
  'guru & wali kelas',
  'guru bk & wali kelas',
  'guru bk riasec',
  'guru erapor',
  'guru mapel',
  'guru piket',
  'wali kelas e-point',
  'wali kelas erapor',
]);

function isSeedTemplateAccount(account: PublicAccount): boolean {
  if (account.id.startsWith('10000000-') || account.id.startsWith('demo-user-')) {
    return true;
  }
  return SEED_TEMPLATE_NAMES.has(account.displayName.trim().toLowerCase());
}

function isPublicStaffAccount(account: PublicAccount): boolean {
  return account.isActive && account.roles.length > 0 && !account.roles.includes('SISWA');
}

function resolveAccountByHeaders(
  accounts: readonly PublicAccount[],
  subject: string,
  username: string | null,
): PublicAccount | null {
  const cleanSub = subject.trim();
  if (cleanSub) {
    const bySub = accounts.find((a) => a.ssoSubject === cleanSub || a.id === cleanSub);
    if (bySub) return bySub;
  }
  const cleanUser = username?.trim().toLowerCase() ?? '';
  if (cleanUser) {
    const byUser = accounts.find(
      (a) => a.username?.toLowerCase() === cleanUser || a.identifier.toLowerCase() === cleanUser,
    );
    if (byUser) return byUser;
  }
  return null;
}

/**
 * Struktur pimpinan, pendidik, dan staf SMK Tiara Nusa untuk dinding lanyard SSO Humanis Insight.
 * Siswa dikecualikan secara ketat; foto diperbarui otomatis saat unggahan terjadi di Humanis atau website bidang.
 */
export class StrukturSekolahService {
  constructor(
    private readonly identityRepository: IdentityRepository,
    private readonly profilePhotos: ProfilePhotoService,
    private readonly fieldIntegrationInbox: FieldIntegrationInboxService,
  ) {}

  async listStructure(): Promise<StrukturSekolahSnapshot> {
    const [accounts, photos] = await Promise.all([
      this.identityRepository.listAccounts(),
      this.profilePhotos.listMeta(),
    ]);

    const photoMap = new Map<string, number>();
    for (const meta of photos) {
      photoMap.set(meta.subject, meta.updatedAt.getTime());
    }

    const staff = accounts.filter(isPublicStaffAccount);

    // Kelompokkan per peran struktural utama agar tidak ada duplikasi jabatan
    // sekaligus otomatis menambahkan peran non-siswa baru bila ada di database.
    const byRole = new Map<string, PublicAccount[]>();
    const extraRoles: string[] = [];
    for (const account of staff) {
      const nonStudentRoles = account.roles.filter((r) => r !== 'SISWA');
      const roleKey =
        STAFF_ROLE_ORDER.find((r) => r !== 'SISWA' && nonStudentRoles.includes(r)) ??
        nonStudentRoles[0] ??
        'GURU';
      const list = byRole.get(roleKey) ?? [];
      list.push(account);
      byRole.set(roleKey, list);
      if (!STAFF_ROLE_ORDER.includes(roleKey) && !extraRoles.includes(roleKey)) {
        extraRoles.push(roleKey);
      }
    }

    const orderedRoles: string[] = [
      ...STAFF_ROLE_ORDER.filter((r) => r !== 'SISWA'),
      ...extraRoles.sort((a, b) => a.localeCompare(b, 'id')),
    ];

    let maxPhotoMs = 0;
    const members: StrukturSekolahMember[] = [];
    const emittedIds = new Set<string>();
    for (let idx = 0; idx < orderedRoles.length; idx++) {
      const roleKey = orderedRoles[idx]!;
      const meta = ROLE_META[roleKey as Exclude<RoleKey, 'SISWA'>];
      const group = byRole.get(roleKey) ?? [];
      const fallbackLabel = roleKey
        .replace(/[_-]+/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const tone = meta?.tone ?? (((idx % 5) + 1) as 1 | 2 | 3 | 4 | 5);
      const roleLabel = ROLE_LABELS[roleKey as RoleKey] ?? fallbackLabel;

      if (group.length === 0) {
        if (!meta) continue;
        members.push({
          id: `role-${roleKey.toLowerCase()}`,
          name: meta.displayName,
          role: roleLabel,
          team: meta.team,
          image: '',
          bio: meta.bio,
          tags: meta.defaultTags,
          tone,
        });
        continue;
      }

      const sorted = [...group].sort((a, b) => {
        const photoDiff = (photoMap.get(b.id) ?? 0) - (photoMap.get(a.id) ?? 0);
        if (photoDiff !== 0) return photoDiff;
        const lenDiff = a.displayName.length - b.displayName.length;
        if (lenDiff !== 0) return lenDiff;
        return a.displayName.localeCompare(b.displayName, 'id');
      });

      const primary = sorted[0]!;
      emittedIds.add(primary.id);
      const photoMs = photoMap.get(primary.id) ?? 0;
      if (photoMs > maxPhotoMs) maxPhotoMs = photoMs;

      const mergedRoles = Array.from(new Set(group.flatMap((a) => a.roles)));
      const accessibleModules = listAccessibleModules(mergedRoles)
        .map((moduleKey) => MODULE_LABELS[moduleKey]);
      const uniqueTags = Array.from(new Set([roleLabel, ...accessibleModules])).slice(0, 3);

      members.push({
        id: primary.id,
        name: meta?.displayName ?? (primary.displayName || fallbackLabel),
        role: roleLabel,
        team: meta?.team ?? `SMK Tiara Nusa · ${roleLabel}`,
        image: photoMs > 0 ? `/api/v1/publik/struktur-foto/${encodeURIComponent(primary.id)}?v=${photoMs}` : '',
        bio: meta?.bio ?? `Pengelola layanan bidang ${roleLabel} SMK Tiara Nusa One.`,
        tags: uniqueTags,
        tone,
      });
    }

    // Setiap akun staf baru non-siswa yang ditambahkan oleh Admin/Kepala Sekolah
    // (di luar template bawaan & bukan duplikat Kepala Sekolah) otomatis masuk ke lanyard struktur.
    const addedStaff = staff
      .filter(
        (account) =>
          !emittedIds.has(account.id) &&
          !account.roles.includes('KEPALA_SEKOLAH') &&
          !isSeedTemplateAccount(account),
      )
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));

    for (let i = 0; i < addedStaff.length; i++) {
      const account = addedStaff[i]!;
      const nonStudentRoles = account.roles.filter((r) => r !== 'SISWA');
      const primaryRoleKey =
        STAFF_ROLE_ORDER.find((r) => r !== 'SISWA' && nonStudentRoles.includes(r)) ??
        nonStudentRoles[0] ??
        'GURU';
      const meta = ROLE_META[primaryRoleKey as Exclude<RoleKey, 'SISWA'>];
      const fallbackLabel = primaryRoleKey
        .replace(/[_-]+/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const roleLabel = ROLE_LABELS[primaryRoleKey as RoleKey] ?? fallbackLabel;
      const customRoleTitle = account.positionTitle?.trim() || roleLabel;
      const photoMs = photoMap.get(account.id) ?? 0;
      if (photoMs > maxPhotoMs) maxPhotoMs = photoMs;
      const accessibleModules = listAccessibleModules(nonStudentRoles).map(
        (moduleKey) => MODULE_LABELS[moduleKey],
      );
      const uniqueTags = Array.from(new Set([roleLabel, ...accessibleModules])).slice(0, 3);

      members.push({
        id: account.id,
        name: account.displayName,
        role: customRoleTitle,
        team: meta?.team ?? `SMK Tiara Nusa · ${roleLabel}`,
        image: photoMs > 0 ? `/api/v1/publik/struktur-foto/${encodeURIComponent(account.id)}?v=${photoMs}` : '',
        bio: meta?.bio ?? `Pengelola layanan bidang ${customRoleTitle} SMK Tiara Nusa One.`,
        tags: uniqueTags,
        tone: meta?.tone ?? ((((members.length + i) % 5) + 1) as 1 | 2 | 3 | 4 | 5),
      });
    }

    return {
      version: maxPhotoMs + members.length,
      updatedAt: new Date(maxPhotoMs || Date.now()).toISOString(),
      members,
    };
  }

  async getMemberPhoto(userId: string): Promise<ProfilePhoto | null> {
    const account = await this.identityRepository.findById(userId);
    if (!account || !isPublicStaffAccount(account)) {
      return null;
    }
    return this.profilePhotos.getByUserId(account.id);
  }

  private verifyAuthorizedSyncService(authHeader: string | null): string {
    const claims = this.fieldIntegrationInbox.verifyServiceToken(authHeader, 'profile:sync');
    const serviceSub = typeof claims.sub === 'string' ? claims.sub : '';
    if (!SERVICE_SUBJECT_SOURCES[serviceSub]) {
      throw new FieldIntegrationError(
        403,
        'ACCESS_DENIED',
        'Subjek layanan tidak diizinkan menyinkronkan foto profil.',
      );
    }
    return serviceSub;
  }

  async getFieldPhotoMeta(
    authHeader: string | null,
    subjectHeader: string | null,
    usernameHeader: string | null,
  ): Promise<{ readonly photoVersion: number | null }> {
    this.verifyAuthorizedSyncService(authHeader);
    const accounts = await this.identityRepository.listAccounts();
    const account = resolveAccountByHeaders(accounts, subjectHeader ?? '', usernameHeader);
    if (!account || !account.isActive) {
      return { photoVersion: null };
    }
    const meta = await this.profilePhotos.getMetaByUserId(account.id);
    return { photoVersion: meta ? meta.updatedAt.getTime() : null };
  }

  async getFieldPhoto(
    authHeader: string | null,
    subjectHeader: string | null,
    usernameHeader: string | null,
  ): Promise<ProfilePhoto | null> {
    this.verifyAuthorizedSyncService(authHeader);
    const accounts = await this.identityRepository.listAccounts();
    const account = resolveAccountByHeaders(accounts, subjectHeader ?? '', usernameHeader);
    if (!account || !account.isActive) {
      return null;
    }
    return this.profilePhotos.getByUserId(account.id);
  }

  async syncFieldPhoto(
    authHeader: string | null,
    subjectHeader: string | null,
    usernameHeader: string | null,
    bytes: Uint8Array,
    declaredLength: number,
  ): Promise<PhotoSyncResult> {
    const serviceSub = this.verifyAuthorizedSyncService(authHeader);
    const accounts = await this.identityRepository.listAccounts();
    const account = resolveAccountByHeaders(accounts, subjectHeader ?? '', usernameHeader);
    if (!account || !account.isActive) {
      return { synced: false, reason: 'skipped', photoVersion: null };
    }
    const saved = await this.profilePhotos.putByUserId(
      account.id,
      bytes,
      declaredLength,
      `${account.displayName} (${serviceSub})`,
      'account.photo_synced',
    );
    return { synced: true, photoVersion: saved.photoVersion };
  }

  async removeFieldPhoto(
    authHeader: string | null,
    subjectHeader: string | null,
    usernameHeader: string | null,
  ): Promise<PhotoSyncResult> {
    const serviceSub = this.verifyAuthorizedSyncService(authHeader);
    const accounts = await this.identityRepository.listAccounts();
    const account = resolveAccountByHeaders(accounts, subjectHeader ?? '', usernameHeader);
    if (!account || !account.isActive) {
      return { synced: false, reason: 'skipped', photoVersion: null };
    }
    await this.profilePhotos.removeByUserId(
      account.id,
      `${account.displayName} (${serviceSub})`,
      'account.photo_removed_sync',
    );
    return { synced: true, photoVersion: null };
  }
}
