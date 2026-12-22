import { createHash, randomBytes } from 'node:crypto';
import { buatSandiSementara, periksaSandiBaru } from '../../domain/identity/password-policy';
import { AccessDeniedError, NotAuthenticatedError, NotFoundError, ValidationError } from '../../domain/shared/domain-error';
import type { AuditSink } from '../authorization/ports/audit-port';
import type { SessionProvider } from '../authorization/ports/session-port';
import type { IdentityRepository } from './ports/identity-repository-port';
import type { PasswordHasher } from './ports/password-hasher-port';
import type { Mailer, PasswordLifecycleStore } from './ports/password-lifecycle-port';

export const RESET_TTL_MINUTES = 30;
const hashToken = (t: string) => createHash('sha256').update(`humanis-reset:${t}`).digest('hex');

/** Pesan yang sama untuk semua permintaan lupa sandi, supaya tidak membocorkan akun mana yang terdaftar. */
export const PESAN_LUPA_SANDI =
  'Bila data cocok dan akun punya email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim dan berlaku 30 menit. Bila tidak ada email masuk, hubungi Admin Sekolah untuk reset dengan verifikasi identitas.';

/**
 * Ubah kata sandi, lupa kata sandi (tautan email sekali pakai), dan reset oleh admin (sandi sementara, wajib diganti).
 */
export class ManagePassword {
  constructor(
    private readonly sessions: SessionProvider,
    private readonly identities: IdentityRepository,
    private readonly hasher: PasswordHasher,
    private readonly store: PasswordLifecycleStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditSink,
    private readonly appBaseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async mustChangeFor(userId: string): Promise<boolean> {
    return this.store.mustChangePassword(userId);
  }

  async status(sessionToken: string | undefined): Promise<{ mustChangePassword: boolean }> {
    const user = await this.sessions.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    return { mustChangePassword: await this.store.mustChangePassword(user.id) };
  }

  async changePassword(sessionToken: string | undefined, input: { current: string; next: string }): Promise<void> {
    const user = await this.sessions.resolve(sessionToken);
    if (!user) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    const akun = await this.identities.findById(user.id);
    if (!akun || !akun.isActive) throw new NotAuthenticatedError('Akun tidak aktif.');
    if (!this.hasher.verify(input.current, akun.passwordHash)) {
      await this.audit.record({ actorUserId: akun.id, actorLabel: akun.displayName, action: 'account.password_change_failed', targetType: 'account', targetId: akun.id });
      throw new ValidationError('Kata sandi saat ini tidak sesuai.');
    }
    if (input.current === input.next) throw new ValidationError('Kata sandi baru harus berbeda dari yang sekarang.');
    const galat = periksaSandiBaru(input.next, { identifier: akun.identifier, username: akun.username });
    if (galat.length) throw new ValidationError(galat.join(' '));
    await this.store.setPassword(akun.id, this.hasher.hash(input.next), false, this.now());
    await this.audit.record({ actorUserId: akun.id, actorLabel: akun.displayName, action: 'account.password_changed', targetType: 'account', targetId: akun.id });
  }

  /** Selalu selesai tanpa galat (kecuali input kosong) agar tidak bisa dipakai menebak akun. */
  async requestReset(identifier: string): Promise<{ message: string }> {
    const id = identifier.trim();
    if (!id) throw new ValidationError('Isi NIP, NISN, NIS, atau nama pengguna.');
    const akun = await this.identities.findByIdentifier(id);
    const email = akun?.email?.trim() ?? '';
    const bisa = Boolean(akun && akun.isActive && !akun.isDemo && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && this.mailer.configured);
    if (akun && bisa) {
      const token = randomBytes(32).toString('base64url');
      const at = this.now();
      await this.store.createResetToken(akun.id, hashToken(token), new Date(at.getTime() + RESET_TTL_MINUTES * 60_000), at);
      const tautan = `${this.appBaseUrl.replace(/\/$/, '')}/reset-sandi#t=${token}`;
      try {
        await this.mailer.send({
          to: email,
          subject: 'Buat kata sandi baru Humanis Insight',
          text: `Halo ${akun.displayName},\n\nKami menerima permintaan membuat kata sandi baru untuk akun Humanis Insight SMK Tiara Nusa One. Buka tautan berikut dalam ${RESET_TTL_MINUTES} menit:\n\n${tautan}\n\nTautan hanya bisa dipakai sekali. Bila Anda tidak meminta ini, abaikan email ini; kata sandi Anda tidak berubah.\n\nHumanis Insight · SMK Tiara Nusa One`,
        });
      } catch {
        await this.audit.record({ actorUserId: null, actorLabel: 'anonim', action: 'account.password_reset_mail_failed', targetType: 'account', targetId: akun.id });
        return { message: PESAN_LUPA_SANDI };
      }
    }
    await this.audit.record({
      actorUserId: null,
      actorLabel: 'anonim',
      action: 'account.password_reset_requested',
      targetType: 'account',
      targetId: akun?.id ?? null,
      metadata: { dikirim: bisa },
    });
    return { message: PESAN_LUPA_SANDI };
  }

  async resetWithToken(token: string, next: string): Promise<void> {
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) throw new ValidationError('Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    const at = this.now();
    // Periksa aturan sandi sebelum token dipakai, supaya token tidak hangus karena salah ketik.
    const pratinjau = periksaSandiBaru(next);
    if (pratinjau.length) throw new ValidationError(pratinjau.join(' '));
    const hasil = await this.store.consumeResetToken(hashToken(token), at);
    if (!hasil) throw new ValidationError('Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    const akun = await this.identities.findById(hasil.userId);
    if (!akun || !akun.isActive) throw new ValidationError('Akun tidak aktif. Hubungi Admin Sekolah.');
    const galat = periksaSandiBaru(next, { identifier: akun.identifier, username: akun.username });
    if (galat.length) throw new ValidationError(`${galat.join(' ')} Minta tautan baru lalu coba lagi.`);
    await this.store.setPassword(akun.id, this.hasher.hash(next), false, at);
    await this.audit.record({ actorUserId: akun.id, actorLabel: akun.displayName, action: 'account.password_reset_completed', targetType: 'account', targetId: akun.id });
  }

  /** Admin mereset sandi setelah memverifikasi identitas langsung. Sandi sementara ditampilkan sekali dan wajib diganti. */
  async adminReset(sessionToken: string | undefined, userId: string): Promise<{ temporaryPassword: string }> {
    const admin = await this.sessions.resolve(sessionToken);
    if (!admin) throw new NotAuthenticatedError('Sesi tidak dikenali.');
    if (!admin.roles.includes('ADMIN_IT')) throw new AccessDeniedError('ACCESS_DENIED', 'Hanya Admin IT yang boleh mereset kata sandi akun lain.');
    if (admin.id === userId) throw new ValidationError('Untuk akun sendiri, pakai menu Ubah kata sandi.');
    const akun = await this.identities.findById(userId);
    if (!akun) throw new NotFoundError('Akun tidak ditemukan.');
    const sementara = buatSandiSementara((n) => randomBytes(n));
    await this.store.setPassword(akun.id, this.hasher.hash(sementara), true, this.now());
    await this.audit.record({ actorUserId: admin.id, actorLabel: admin.displayName, action: 'account.password_reset_by_admin', targetType: 'account', targetId: akun.id });
    return { temporaryPassword: sementara };
  }
}
