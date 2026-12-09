/**
 * Port siklus kata sandi: menyimpan sandi baru, menandai wajib ganti, dan token reset sekali pakai.
 * Token hanya disimpan sebagai hash SHA-256; nilai aslinya hanya ada di tautan email.
 */
export interface PasswordLifecycleStore {
  /** Ganti hash sandi. `mustChange` true untuk sandi sementara (wajib diganti saat masuk). */
  setPassword(userId: string, passwordHash: string, mustChange: boolean, at: Date): Promise<boolean>;
  mustChangePassword(userId: string): Promise<boolean>;
  /** Simpan token reset baru dan batalkan token lain milik akun yang sama yang belum dipakai. */
  createResetToken(userId: string, tokenHash: string, expiresAt: Date, at: Date): Promise<void>;
  /** Pakai token secara atomik. Null bila tidak ada, sudah dipakai, atau kedaluwarsa. */
  consumeResetToken(tokenHash: string, at: Date): Promise<{ userId: string } | null>;
}

export interface Mailer {
  readonly configured: boolean;
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}
