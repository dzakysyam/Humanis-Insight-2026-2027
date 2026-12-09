import type { Mailer } from '../../application/identity/ports/password-lifecycle-port';
import { kirimEmailSmtp, type KonfigSmtp } from './smtp-client';

type Env = Record<string, string | undefined>;

/** SMTP sekolah dari env. Tanpa SMTP_HOST dan SMTP_FROM, mailer dianggap belum diatur dan lupa sandi diarahkan ke Admin. */
export function bacaKonfigSmtp(env: Env = process.env): KonfigSmtp | null {
  if (!env.SMTP_HOST || !env.SMTP_FROM) return null;
  const port = Number(env.SMTP_PORT || '587');
  return {
    host: env.SMTP_HOST,
    port,
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === '1' : port === 465,
    user: env.SMTP_USER || null,
    pass: env.SMTP_PASS || null,
    from: env.SMTP_FROM,
    izinkanTanpaTls: env.SMTP_IZINKAN_TANPA_TLS === '1',
  };
}

export class SmtpMailer implements Mailer {
  constructor(private readonly konfig: KonfigSmtp | null) {}
  get configured() {
    return this.konfig !== null;
  }
  async send(m: { to: string; subject: string; text: string }): Promise<void> {
    if (!this.konfig) throw new Error('SMTP belum diatur.');
    await kirimEmailSmtp(this.konfig, { ke: m.to, subjek: m.subject, isi: m.text });
  }
}

/** Untuk uji: menyimpan pesan di memori. */
export class MemoryMailer implements Mailer {
  readonly sent: { to: string; subject: string; text: string }[] = [];
  constructor(readonly configured = true) {}
  async send(m: { to: string; subject: string; text: string }): Promise<void> {
    this.sent.push(m);
  }
}
