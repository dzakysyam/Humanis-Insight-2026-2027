import { randomUUID } from 'node:crypto';
import type {
  AccountRecord,
  IdentityRepository,
  PublicAccount,
  UpdateAccountProfileInput,
} from '../../application/identity/ports/identity-repository-port';
import type { PasswordHasher } from '../../application/identity/ports/password-hasher-port';
import type { RoleKey } from '../../domain/identity/role';

/**
 * Kata sandi demo sintetis untuk lingkungan lokal dan pengujian.
 * Tidak dipakai pada produksi.
 */
export const DEMO_SSO_PASSWORD = 'DemoHumanis2026!';

/**
 * Penyimpanan identitas in-memory dengan seed Data Demo per role.
 *
 * shortcut: data perubahan role di mode lokal tanpa DATABASE_URL akan kembali
 * ke seed saat server restart; ganti ke adapter Prisma ketika migrasi PostgreSQL aktif.
 */
export class InMemoryIdentityRepository implements IdentityRepository {
  private readonly accounts = new Map<string, AccountRecord>();

  constructor(passwordHasher: PasswordHasher) {
    const demoHash = passwordHasher.hash(DEMO_SSO_PASSWORD);

    const seeds: readonly AccountRecord[] = [
      {
        id: 'demo-user-kepala-sekolah',
        identifier: '9000000000000001',
        identifierKind: 'NIP',
        displayName: 'Demo Kepala Sekolah',
        email: 'kepala-sekolah.demo@example.sch.id',
        phone: '(021) 0000-0001 (Data Demo)',
        positionTitle: 'Kepala Sekolah',
        roles: ['KEPALA_SEKOLAH'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'sso:nip:9000000000000001',
        studentId: null,
        className: null,
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-admin',
        identifier: '9000000000000002',
        identifierKind: 'NIP',
        displayName: 'Demo Admin',
        email: 'admin.demo@example.sch.id',
        phone: '(021) 0000-0002 (Data Demo)',
        positionTitle: 'Administrator Sistem',
        roles: ['ADMIN_IT'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'sso:nip:9000000000000002',
        studentId: null,
        className: null,
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-bk',
        identifier: '9000000000000003',
        identifierKind: 'NIP',
        displayName: 'Demo Bimbingan Konseling',
        email: 'bk.demo@example.sch.id',
        phone: '(021) 0000-0003 (Data Demo)',
        positionTitle: 'Koordinator BK',
        roles: ['BK'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'sso:nip:9000000000000003',
        studentId: null,
        className: null,
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-guru',
        identifier: '9000000000000004',
        identifierKind: 'NIP',
        displayName: 'Demo Guru',
        email: 'guru.demo@example.sch.id',
        phone: '(021) 0000-0004 (Data Demo)',
        positionTitle: 'Guru Mata Pelajaran',
        roles: ['GURU'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'sso:nip:9000000000000004',
        studentId: null,
        className: null,
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-tata-usaha',
        identifier: '9000000000000005',
        identifierKind: 'NIP',
        displayName: 'Demo Tata Usaha',
        email: 'tu.demo@example.sch.id',
        phone: '(021) 0000-0005 (Data Demo)',
        positionTitle: 'Staf Tata Usaha',
        roles: ['TATA_USAHA'],
        ssoProvider: 'INTERNAL_NIP',
        ssoSubject: 'sso:nip:9000000000000005',
        studentId: null,
        className: null,
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-siswa-1',
        identifier: '9000000001',
        identifierKind: 'NISN',
        displayName: 'Demo Siswa Satu',
        email: 'siswa1.demo@example.sch.id',
        phone: '0800-0000-0001 (Data Demo)',
        positionTitle: 'Siswa Aktif',
        roles: ['SISWA'],
        ssoProvider: 'INTERNAL_NISN',
        ssoSubject: 'sso:nisn:9000000001',
        studentId: 'demo-student-001',
        className: 'XI RPL 1 (Data Demo)',
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
      {
        id: 'demo-user-siswa-2',
        identifier: '9000000002',
        identifierKind: 'NISN',
        displayName: 'Demo Siswa Dua',
        email: 'siswa2.demo@example.sch.id',
        phone: '0800-0000-0002 (Data Demo)',
        positionTitle: 'Siswa Aktif',
        roles: ['SISWA'],
        ssoProvider: 'INTERNAL_NISN',
        ssoSubject: 'sso:nisn:9000000002',
        studentId: 'demo-student-002',
        className: 'XI TKJ 2 (Data Demo)',
        isActive: true,
        isDemo: true,
        passwordHash: demoHash,
      },
    ];

    for (const account of seeds) {
      this.accounts.set(account.id, account);
    }
  }

  async findByIdentifier(identifier: string): Promise<AccountRecord | null> {
    const normalized = identifier.trim();
    for (const account of this.accounts.values()) {
      if (account.identifier === normalized) {
        return account;
      }
    }
    return null;
  }

  async findById(userId: string): Promise<AccountRecord | null> {
    return this.accounts.get(userId) ?? null;
  }

  async listAccounts(): Promise<readonly PublicAccount[]> {
    return [...this.accounts.values()].map(({ passwordHash: _omitted, ...account }) => {
      void _omitted;
      return account;
    });
  }

  async createAccount(input: Omit<AccountRecord, 'id'>): Promise<PublicAccount> {
    const record: AccountRecord = {
      ...input,
      id: `user-${randomUUID().slice(0, 8)}`,
    };
    this.accounts.set(record.id, record);
    const { passwordHash: _omitted, ...publicAccount } = record;
    void _omitted;
    return publicAccount;
  }

  async updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<PublicAccount | null> {
    const current = this.accounts.get(userId);
    if (!current) {
      return null;
    }
    const nextIdentifier = input.identifier.trim();
    const subjectPrefix = current.identifierKind === 'NISN' ? 'sso:nisn:' : 'sso:nip:';
    const next: AccountRecord = {
      ...current,
      displayName: input.displayName.trim(),
      identifier: nextIdentifier,
      ssoSubject: `${subjectPrefix}${nextIdentifier}`,
      email: input.email.trim(),
      phone: input.phone.trim(),
      positionTitle: input.positionTitle.trim(),
    };
    this.accounts.set(userId, next);
    const { passwordHash: _omitted, ...publicAccount } = next;
    void _omitted;
    return publicAccount;
  }

  async updateRoles(userId: string, roles: readonly RoleKey[]): Promise<PublicAccount | null> {
    const current = this.accounts.get(userId);
    if (!current) {
      return null;
    }
    const next: AccountRecord = { ...current, roles: [...roles] };
    this.accounts.set(userId, next);
    const { passwordHash: _omitted, ...publicAccount } = next;
    void _omitted;
    return publicAccount;
  }

  async setActive(userId: string, isActive: boolean): Promise<PublicAccount | null> {
    const current = this.accounts.get(userId);
    if (!current) {
      return null;
    }
    const next: AccountRecord = { ...current, isActive };
    this.accounts.set(userId, next);
    const { passwordHash: _omitted, ...publicAccount } = next;
    void _omitted;
    return publicAccount;
  }

  /** Dipakai InMemoryPasswordLifecycleStore. */
  replacePasswordHash(userId: string, passwordHash: string): boolean {
    const current = this.accounts.get(userId);
    if (!current) return false;
    this.accounts.set(userId, { ...current, passwordHash });
    return true;
  }
}
