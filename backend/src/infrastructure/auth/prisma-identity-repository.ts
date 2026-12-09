import type {
  AccountRecord,
  IdentityRepository,
  PublicAccount,
  SsoProviderKind,
  UpdateAccountProfileInput,
} from '../../application/identity/ports/identity-repository-port';
import { ROLE_KEYS, type RoleKey } from '../../domain/identity/role';
import type { PrismaClient } from '../persistence/generated/prisma/client';

function isRoleKey(value: string): value is RoleKey {
  return (ROLE_KEYS as readonly string[]).includes(value);
}

function toProviderKind(value: string): SsoProviderKind {
  if (value === 'INTERNAL_NIP' || value === 'INTERNAL_NISN' || value === 'OIDC_PENDING') {
    return value;
  }
  return 'INTERNAL_NIP';
}

function mapUserToAccount(user: {
  id: string;
  nip: string | null;
  nisn: string | null;
  username?: string | null;
  displayName: string;
  email: string;
  phone: string;
  positionTitle: string;
  passwordHash: string | null;
  ssoProvider: string;
  ssoSubject: string | null;
  studentId: string | null;
  className: string | null;
  isActive: boolean;
  isDemo: boolean;
  userRoles: { role: { key: string } }[];
}): AccountRecord {
  const isStudent = Boolean(user.nisn && !user.nip);
  const identifier = user.nip ?? user.nisn ?? user.username ?? user.id;
  const roles = user.userRoles.map((ur) => ur.role.key).filter(isRoleKey);
  return {
    id: user.id,
    identifier,
    identifierKind: isStudent ? 'NISN' : 'NIP',
    username: user.username ?? null,
    displayName: user.displayName,
    email: user.email,
    phone: user.phone,
    positionTitle: user.positionTitle,
    roles,
    ssoProvider: toProviderKind(user.ssoProvider),
    ssoSubject: user.ssoSubject ?? (user.nip || user.nisn ? `humanis:${isStudent ? 'nisn' : 'nip'}:${identifier}` : `humanis:user:${identifier}`),
    studentId: user.studentId,
    className: user.className,
    isActive: user.isActive,
    isDemo: user.isDemo,
    passwordHash: user.passwordHash ?? '',
  };
}

function toPublic(account: AccountRecord): PublicAccount {
  const { passwordHash: _ignored, ...pub } = account;
  void _ignored;
  return pub;
}

export class PrismaIdentityRepository implements IdentityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByIdentifier(identifier: string): Promise<AccountRecord | null> {
    const normalized = identifier.trim();
    if (!normalized) return null;
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ nip: normalized }, { nisn: normalized }, { username: normalized.toLowerCase() }] },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return user ? mapUserToAccount(user) : null;
  }

  async findById(userId: string): Promise<AccountRecord | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return user ? mapUserToAccount(user) : null;
  }

  async listAccounts(): Promise<readonly PublicAccount[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return users.map((u) => toPublic(mapUserToAccount(u)));
  }

  async createAccount(input: Omit<AccountRecord, 'id'>): Promise<PublicAccount> {
    const roleRows = await this.prisma.role.findMany({
      where: { key: { in: [...input.roles] } },
    });

    const created = await this.prisma.user.create({
      data: {
        nip: input.identifierKind === 'NIP' ? input.identifier : null,
        nisn: input.identifierKind === 'NISN' ? input.identifier : null,
        displayName: input.displayName,
        email: input.email,
        phone: input.phone,
        positionTitle: input.positionTitle,
        passwordHash: input.passwordHash,
        ssoProvider: input.ssoProvider,
        ssoSubject: input.ssoSubject,
        studentId: input.studentId,
        className: input.className,
        isActive: input.isActive,
        isDemo: input.isDemo,
        userRoles: {
          create: roleRows.map((r) => ({ roleId: r.id })),
        },
      },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return toPublic(mapUserToAccount(created));
  }

  async updateProfile(
    userId: string,
    input: UpdateAccountProfileInput,
  ): Promise<PublicAccount | null> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return null;

    const isStudent = Boolean(existing.nisn && !existing.nip);
    const nextIdentifier = input.identifier.trim();
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(isStudent ? { nisn: nextIdentifier } : { nip: nextIdentifier }),
        ssoSubject: `${isStudent ? 'humanis:nisn:' : 'humanis:nip:'}${nextIdentifier}`,
        displayName: input.displayName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        positionTitle: input.positionTitle.trim(),
      },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return toPublic(mapUserToAccount(updated));
  }

  async updateRoles(userId: string, roles: readonly RoleKey[]): Promise<PublicAccount | null> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return null;

    const roleRows = await this.prisma.role.findMany({
      where: { key: { in: [...roles] } },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.userRole.deleteMany({ where: { userId } });
      if (roleRows.length > 0) {
        await tx.userRole.createMany({
          data: roleRows.map((r) => ({ userId, roleId: r.id })),
        });
      }
    });

    const updated = await this.findById(userId);
    return updated ? toPublic(updated) : null;
  }

  async setActive(userId: string, isActive: boolean): Promise<PublicAccount | null> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) return null;
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      include: { userRoles: { include: { role: { select: { key: true } } } } },
    });
    return toPublic(mapUserToAccount(updated));
  }
}
