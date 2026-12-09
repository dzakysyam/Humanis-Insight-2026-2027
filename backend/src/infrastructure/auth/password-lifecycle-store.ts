import type { PasswordLifecycleStore } from '../../application/identity/ports/password-lifecycle-port';
import type { PrismaClient } from '../persistence/generated/prisma/client';
import type { InMemoryIdentityRepository } from './in-memory-identity-repository';

export class InMemoryPasswordLifecycleStore implements PasswordLifecycleStore {
  private readonly wajibGanti = new Set<string>();
  private readonly token = new Map<string, { userId: string; expiresAt: Date; usedAt: Date | null }>();
  constructor(private readonly identities: InMemoryIdentityRepository) {}

  async setPassword(userId: string, passwordHash: string, mustChange: boolean): Promise<boolean> {
    const ok = this.identities.replacePasswordHash(userId, passwordHash);
    if (ok) {
      if (mustChange) this.wajibGanti.add(userId);
      else this.wajibGanti.delete(userId);
    }
    return ok;
  }
  async mustChangePassword(userId: string): Promise<boolean> {
    return this.wajibGanti.has(userId);
  }
  async createResetToken(userId: string, tokenHash: string, expiresAt: Date, at: Date): Promise<void> {
    for (const t of this.token.values()) if (t.userId === userId && !t.usedAt) t.usedAt = at;
    this.token.set(tokenHash, { userId, expiresAt, usedAt: null });
  }
  async consumeResetToken(tokenHash: string, at: Date): Promise<{ userId: string } | null> {
    const t = this.token.get(tokenHash);
    if (!t || t.usedAt || t.expiresAt.getTime() <= at.getTime()) return null;
    t.usedAt = at;
    return { userId: t.userId };
  }
}

export class PrismaPasswordLifecycleStore implements PasswordLifecycleStore {
  constructor(private readonly prisma: PrismaClient) {}

  async setPassword(userId: string, passwordHash: string, mustChange: boolean, at: Date): Promise<boolean> {
    const r = await this.prisma.user.updateMany({ where: { id: userId }, data: { passwordHash, mustChangePassword: mustChange, passwordChangedAt: at } });
    return r.count === 1;
  }
  async mustChangePassword(userId: string): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { mustChangePassword: true } });
    return Boolean(u?.mustChangePassword);
  }
  async createResetToken(userId: string, tokenHash: string, expiresAt: Date, at: Date): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: at } }),
      this.prisma.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } }),
    ]);
  }
  async consumeResetToken(tokenHash: string, at: Date): Promise<{ userId: string } | null> {
    const t = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
    if (!t) return null;
    const r = await this.prisma.passwordResetToken.updateMany({ where: { id: t.id, usedAt: null, expiresAt: { gt: at } }, data: { usedAt: at } });
    return r.count === 1 ? { userId: t.userId } : null;
  }
}
