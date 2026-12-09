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
  readonly team: string;
  readonly bio: string;
};

const STAFF_ROLE_ORDER: readonly RoleKey[] = ['KEPALA_SEKOLAH', 'ADMIN', 'TATA_USAHA', 'BK', 'GURU'];

const ROLE_META: Readonly<Record<Exclude<RoleKey, 'SISWA'>, RoleMeta>> = {
  KEPALA_SEKOLAH: {
    order: 1,
    tone: 1,
    team: 'SMK Tiara Nusa · Pimpinan',
    bio: 'Memimpin tata kelola sekolah, memantau capaian lintas bidang, dan meninjau laporan kinerja.',
  },
  ADMIN: {
    order: 2,
    tone: 2,
    team: 'SMK Tiara Nusa · Pengelola Sistem',
    bio: 'Mengelola akun SSO, hak akses lintas aplikasi, dan kesiapan layanan digital sekolah.',
  },
  TATA_USAHA: {
    order: 3,
    tone: 5,
    team: 'SMK Tiara Nusa · Tata Usaha',
    bio: 'Mengelola administrasi persuratan, data siswa, dan pelaporan keuangan di SENTRA.',
  },
  BK: {
    order: 4,
    tone: 4,
    team: 'SMK Tiara Nusa · Bimbingan Konseling',
    bio: 'Mendampingi siswa, memantau poin pembinaan, asesmen minat bakat, dan Tracer Study.',
  },
  GURU: {
    order: 5,
    tone: 3,
    team: 'SMK Tiara Nusa · Pendidik',
    bio: 'Melaksanakan pembelajaran, presensi kelas, dan pelaporan capaian kinerja guru.',
  },
};

function primaryStaffRole(roles: readonly RoleKey[]): Exclude<RoleKey, 'SISWA'> {
  for (const key of STAFF_ROLE_ORDER) {
    if (roles.includes(key) && key !== 'SISWA') return key;
  }
  return 'GURU';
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

    const staff = accounts.filter(isPublicStaffAccount).sort((a, b) => {
      const orderDiff =
        ROLE_META[primaryStaffRole(a.roles)].order - ROLE_META[primaryStaffRole(b.roles)].order;
      if (orderDiff !== 0) return orderDiff;
      return a.displayName.localeCompare(b.displayName, 'id');
    });

    let maxPhotoMs = 0;
    const members: StrukturSekolahMember[] = staff.map((account) => {
      const roleKey = primaryStaffRole(account.roles);
      const meta = ROLE_META[roleKey];
      const photoMs = photoMap.get(account.id) ?? 0;
      if (photoMs > maxPhotoMs) maxPhotoMs = photoMs;

      const accessibleModules = listAccessibleModules(account.roles)
        .map((moduleKey) => MODULE_LABELS[moduleKey])
        .slice(0, 2);

      return {
        id: account.id,
        name: account.displayName,
        role: account.positionTitle.trim() || ROLE_LABELS[roleKey],
        team: meta.team,
        image: photoMs > 0 ? `/api/v1/publik/struktur-foto/${encodeURIComponent(account.id)}?v=${photoMs}` : '',
        bio: meta.bio,
        tags: [ROLE_LABELS[roleKey], ...accessibleModules].slice(0, 3),
        tone: meta.tone,
      };
    });

    return {
      version: maxPhotoMs,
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
    if (!account || !isPublicStaffAccount(account)) {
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
    if (!account || !isPublicStaffAccount(account)) {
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
