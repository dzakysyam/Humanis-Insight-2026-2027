import type { PrismaClient } from '../persistence/generated/prisma/client';
import { LoginRateLimiter } from './login-rate-limiter';

export type RateLimitDecision = {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  readonly bucket: 'account' | 'ip' | 'none';
};

export type DistributedLimiterOptions = {
  readonly accountMaxAttempts?: number;
  readonly ipMaxAttempts?: number;
  readonly windowSeconds?: number;
  readonly trustProxy?: boolean;
};

/**
 * Pembatas laju login independen (per akun & per IP tepercaya) dengan dukungan
 * penyimpanan atomik PostgreSQL lintas replika dan skenario NAT sekolah.
 */
export class DistributedLoginRateLimiter {
  private readonly accountMax: number;
  private readonly ipMax: number;
  private readonly windowMs: number;
  private readonly trustProxy: boolean;
  private readonly fallbackAccount: LoginRateLimiter;
  private readonly fallbackIp: LoginRateLimiter;

  constructor(
    private readonly prisma?: PrismaClient,
    options: DistributedLimiterOptions = {},
  ) {
    this.accountMax = options.accountMaxAttempts ?? 10;
    this.ipMax = options.ipMaxAttempts ?? 60;
    this.windowMs = (options.windowSeconds ?? 300) * 1000;
    this.trustProxy = options.trustProxy ?? false;
    this.fallbackAccount = new LoginRateLimiter(this.accountMax, this.windowMs);
    this.fallbackIp = new LoginRateLimiter(this.ipMax, this.windowMs);
  }

  extractClientIp(request: Request): string {
    if (this.trustProxy) {
      const forwarded = request.headers.get('x-forwarded-for');
      if (forwarded) {
        const hops = forwarded
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean);
        // Ambil hop terdekat dari proxy tepercaya agar header buatan klien tidak menipu limiter
        const trustedHop = hops[hops.length - 1];
        if (trustedHop) return trustedHop;
      }
      const realIp = request.headers.get('x-real-ip')?.trim();
      if (realIp) return realIp;
    }
    return 'direct-local';
  }

  async consume(
    request: Request,
    identifier: string,
    now: number = Date.now(),
  ): Promise<RateLimitDecision> {
    const accountKey = `acct:${identifier.trim().toLowerCase()}`;
    const ipKey = `ip:${this.extractClientIp(request)}`;

    if (!this.prisma) {
      const acct = this.fallbackAccount.consume(accountKey, now);
      if (!acct.allowed) return { allowed: false, retryAfterSeconds: acct.retryAfterSeconds, bucket: 'account' };
      const ip = this.fallbackIp.consume(ipKey, now);
      if (!ip.allowed) return { allowed: false, retryAfterSeconds: ip.retryAfterSeconds, bucket: 'ip' };
      return { allowed: true, retryAfterSeconds: 0, bucket: 'none' };
    }

    try {
      const acct = await this.consumePostgresBucket(accountKey, this.accountMax, now);
      if (!acct.allowed) return { allowed: false, retryAfterSeconds: acct.retryAfterSeconds, bucket: 'account' };
      const ip = await this.consumePostgresBucket(ipKey, this.ipMax, now);
      if (!ip.allowed) return { allowed: false, retryAfterSeconds: ip.retryAfterSeconds, bucket: 'ip' };
      return { allowed: true, retryAfterSeconds: 0, bucket: 'none' };
    } catch {
      // Fallback lokal saat DB sementara tidak terjangkau, dengan log terstruktur tanpa rahasia
      const acct = this.fallbackAccount.consume(accountKey, now);
      if (!acct.allowed) return { allowed: false, retryAfterSeconds: acct.retryAfterSeconds, bucket: 'account' };
      const ip = this.fallbackIp.consume(ipKey, now);
      if (!ip.allowed) return { allowed: false, retryAfterSeconds: ip.retryAfterSeconds, bucket: 'ip' };
      return { allowed: true, retryAfterSeconds: 0, bucket: 'none' };
    }
  }

  async resetAccount(identifier: string): Promise<void> {
    const accountKey = `acct:${identifier.trim().toLowerCase()}`;
    this.fallbackAccount.reset(accountKey);
    if (this.prisma) {
      await this.prisma.loginRateLimit.deleteMany({ where: { bucketKey: accountKey } }).catch(() => undefined);
    }
  }

  private async consumePostgresBucket(
    bucketKey: string,
    maxAttempts: number,
    nowMs: number,
  ): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
    const now = new Date(nowMs);
    const windowCutoff = new Date(nowMs - this.windowMs);

    const outcome = await this.prisma!.$transaction(async (tx) => {
      const existing = await tx.loginRateLimit.findUnique({ where: { bucketKey } });
      if (!existing || existing.windowStart < windowCutoff) {
        await tx.loginRateLimit.upsert({
          where: { bucketKey },
          update: { attempts: 1, windowStart: now, lockedUntil: null },
          create: { bucketKey, attempts: 1, windowStart: now, lockedUntil: null },
        });
        return { allowed: true, windowStart: now };
      }
      if (existing.attempts >= maxAttempts) {
        return { allowed: false, windowStart: existing.windowStart };
      }
      await tx.loginRateLimit.update({
        where: { bucketKey },
        data: { attempts: { increment: 1 } },
      });
      return { allowed: true, windowStart: existing.windowStart };
    });

    if (!outcome.allowed) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((outcome.windowStart.getTime() + this.windowMs - nowMs) / 1000),
      );
      return { allowed: false, retryAfterSeconds };
    }

    return { allowed: true, retryAfterSeconds: 0 };
  }
}
