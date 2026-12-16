import { NotAuthenticatedError } from '../../domain/shared/domain-error';
import {
  MemoryPhotoStore,
  PHOTO_MAX_BYTES,
  PhotoError,
  validatePhoto,
  type PhotoMime,
  type ProfilePhotoStore,
} from '../../domain/identity/profile-photo';
import type { AuditSink } from '../../application/authorization/ports/audit-port';
import type { SessionProvider } from '../../application/authorization/ports/session-port';
import type { PrismaClient } from '../persistence/generated/prisma/client';

/**
 * Foto profil akun Humanis Insight. Humanis adalah penyedia SSO, jadi setiap sesi Humanis adalah sesi SSO.
 * Foto ini milik Humanis saja; tiap website bidang menyimpan fotonya sendiri.
 */
export class ProfilePhotoService {
  private readonly store: ProfilePhotoStore;

  constructor(
    private readonly sessionProvider: SessionProvider,
    private readonly audit: AuditSink,
    prisma?: PrismaClient,
  ) {
    this.store = prisma ? prismaStore(prisma) : new MemoryPhotoStore();
  }

  private async user(sessionToken: string | undefined) {
    const user = await this.sessionProvider.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    return user;
  }

  async status(sessionToken: string | undefined) {
    const user = await this.user(sessionToken);
    const meta = await this.store.meta(user.id);
    return { sso: true, photoVersion: meta ? meta.updatedAt.getTime() : null, photoAvailable: true };
  }

  async get(sessionToken: string | undefined) {
    const user = await this.user(sessionToken);
    return this.store.get(user.id);
  }

  async put(sessionToken: string | undefined, bytes: Uint8Array, declaredLength: number) {
    const user = await this.user(sessionToken);
    if (declaredLength > PHOTO_MAX_BYTES) throw new PhotoError(413, 'Ukuran foto maksimal 1 MB');
    const mime = validatePhoto(bytes);
    const meta = await this.store.put(user.id, mime, bytes);
    await this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'account.photo_updated', targetType: 'user', targetId: user.id });
    return { photoVersion: meta.updatedAt.getTime() };
  }

  async remove(sessionToken: string | undefined) {
    const user = await this.user(sessionToken);
    await this.store.remove(user.id);
    await this.audit.record({ actorUserId: user.id, actorLabel: user.displayName, action: 'account.photo_removed', targetType: 'user', targetId: user.id });
    return { photoVersion: null };
  }

  async listMeta() {
    return this.store.listMeta();
  }

  async getMetaByUserId(userId: string) {
    return this.store.meta(userId);
  }

  async getByUserId(userId: string) {
    return this.store.get(userId);
  }

  async putByUserId(
    userId: string,
    bytes: Uint8Array,
    declaredLength: number,
    actorLabel: string,
    auditAction = 'account.photo_synced',
  ) {
    if (declaredLength > PHOTO_MAX_BYTES) throw new PhotoError(413, 'Ukuran foto maksimal 1 MB');
    const mime = validatePhoto(bytes);
    const meta = await this.store.put(userId, mime, bytes);
    await this.audit.record({ actorUserId: userId, actorLabel, action: auditAction, targetType: 'user', targetId: userId });
    return { photoVersion: meta.updatedAt.getTime() };
  }

  async removeByUserId(userId: string, actorLabel: string, auditAction = 'account.photo_removed_sync') {
    await this.store.remove(userId);
    await this.audit.record({ actorUserId: userId, actorLabel, action: auditAction, targetType: 'user', targetId: userId });
    return { photoVersion: null };
  }
}

function prismaStore(prisma: PrismaClient): ProfilePhotoStore {
  return {
    async meta(subject) {
      return prisma.userProfilePhoto.findUnique({ where: { userId: subject }, select: { userId: true, updatedAt: true } })
        .then((row) => (row ? { subject: row.userId, updatedAt: row.updatedAt } : null));
    },
    async listMeta() {
      const rows = await prisma.userProfilePhoto.findMany({ select: { userId: true, updatedAt: true } });
      return rows.map((row) => ({ subject: row.userId, updatedAt: row.updatedAt }));
    },
    async get(subject) {
      const row = await prisma.userProfilePhoto.findUnique({ where: { userId: subject } });
      return row ? { subject: row.userId, mime: row.mime as PhotoMime, bytes: new Uint8Array(row.bytes), updatedAt: row.updatedAt } : null;
    },
    async put(subject, mime, bytes) {
      const data = Buffer.from(bytes);
      const row = await prisma.userProfilePhoto.upsert({
        where: { userId: subject },
        create: { userId: subject, mime, bytes: data },
        update: { mime, bytes: data },
        select: { userId: true, updatedAt: true },
      });
      return { subject: row.userId, updatedAt: row.updatedAt };
    },
    async remove(subject) {
      await prisma.userProfilePhoto.deleteMany({ where: { userId: subject } });
    },
  };
}
