// Disalin dari PRESTA v2 (src/lib/notifikasi/smtp.ts): klien SMTP kecil tanpa dependensi, diuji di kedua repo.
import { randomUUID } from "node:crypto";
import net from "node:net";
import tls from "node:tls";

/**
 * Klien SMTP kecil (tanpa dependensi) untuk mengirim email teks polos lewat SMTP sekolah.
 * Mendukung TLS langsung (port 465) dan STARTTLS (port 587). Sandi tidak pernah dikirim tanpa TLS
 * kecuali `izinkanTanpaTls` diaktifkan (hanya untuk server uji lokal).
 */
export type KonfigSmtp = {
  readonly host: string;
  readonly port: number;
  readonly secure: boolean;
  readonly user: string | null;
  readonly pass: string | null;
  readonly from: string;
  readonly izinkanTanpaTls?: boolean;
  readonly batasWaktuMs?: number;
};

export type Email = { readonly ke: string; readonly subjek: string; readonly isi: string };

export class GalatSmtp extends Error {
  constructor(message: string, public readonly sementara: boolean) {
    super(message);
  }
}

const CRLF = "\r\n";

function encodeHeader(teks: string): string {
  return /^[\x20-\x7e]*$/.test(teks) ? teks : `=?UTF-8?B?${Buffer.from(teks, "utf8").toString("base64")}?=`;
}

function bungkus76(b64: string): string {
  return b64.replace(/.{1,76}/g, (m) => `${m}${CRLF}`);
}

function alamatSaja(from: string): string {
  const m = /<([^>]+)>/.exec(from);
  return (m ? m[1]! : from).trim();
}

function bersihkanBaris(v: string): string {
  return v.replace(/[\r\n]+/g, " ").trim();
}

export function susunMime(c: Pick<KonfigSmtp, "from">, e: Email, sekarang = new Date()): string {
  const domain = alamatSaja(c.from).split("@")[1] ?? "presta.local";
  const kepala = [
    `From: ${bersihkanBaris(c.from)}`,
    `To: ${bersihkanBaris(e.ke)}`,
    `Subject: ${encodeHeader(bersihkanBaris(e.subjek))}`,
    `Date: ${sekarang.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "Auto-Submitted: auto-generated",
  ];
  return `${kepala.join(CRLF)}${CRLF}${CRLF}${bungkus76(Buffer.from(e.isi.replace(/\r?\n/g, CRLF), "utf8").toString("base64"))}`;
}

type Balasan = { kode: number; baris: string[] };

class Sesi {
  private buffer = "";
  private menunggu: ((b: Balasan) => void) | null = null;
  private galat: Error | null = null;
  constructor(public socket: net.Socket | tls.TLSSocket) {
    this.pasang(socket);
  }
  lepas() {
    this.socket.removeAllListeners("data");
    this.socket.removeAllListeners("error");
  }
  pasang(s: net.Socket | tls.TLSSocket) {
    // Lepas pendengar dari soket lama (STARTTLS): setelah dibungkus TLS, byte mentahnya terenkripsi.
    this.socket.removeAllListeners("data");
    this.socket.removeAllListeners("error");
    this.socket = s;
    s.on("data", (d: Buffer) => {
      this.buffer += d.toString("utf8");
      this.coba();
    });
    s.on("error", (e) => {
      this.galat = e;
      this.menunggu?.({ kode: 0, baris: [e.message] });
    });
  }
  private coba() {
    if (!this.menunggu) return;
    const baris = this.buffer.split(CRLF);
    for (let i = 0; i < baris.length - 1; i++) {
      if (/^\d{3} /.test(baris[i]!)) {
        const ambil = baris.slice(0, i + 1);
        this.buffer = baris.slice(i + 1).join(CRLF);
        const cb = this.menunggu;
        this.menunggu = null;
        cb({ kode: Number(ambil[i]!.slice(0, 3)), baris: ambil.map((b) => b.slice(4)) });
        return;
      }
    }
  }
  baca(batasMs: number): Promise<Balasan> {
    if (this.galat) return Promise.resolve({ kode: 0, baris: [this.galat.message] });
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        this.menunggu = null;
        reject(new GalatSmtp("Server SMTP tidak menjawab.", true));
      }, batasMs);
      this.menunggu = (b) => {
        clearTimeout(t);
        resolve(b);
      };
      this.coba();
    });
  }
  async perintah(baris: string, harap: number[], batasMs: number, label = baris.split(" ")[0]): Promise<Balasan> {
    this.socket.write(`${baris}${CRLF}`);
    const b = await this.baca(batasMs);
    if (!harap.includes(b.kode)) {
      throw new GalatSmtp(`SMTP menolak ${label}: ${b.kode} ${b.baris.join(" ").slice(0, 160)}`, b.kode === 0 || (b.kode >= 400 && b.kode < 500));
    }
    return b;
  }
}

function sambung(c: KonfigSmtp, batasMs: number): Promise<net.Socket | tls.TLSSocket> {
  return new Promise((resolve, reject) => {
    const s = c.secure ? tls.connect({ host: c.host, port: c.port, servername: c.host }) : net.connect({ host: c.host, port: c.port });
    const t = setTimeout(() => {
      s.destroy();
      reject(new GalatSmtp("Tidak bisa tersambung ke server SMTP.", true));
    }, batasMs);
    s.once(c.secure ? "secureConnect" : "connect", () => {
      clearTimeout(t);
      resolve(s);
    });
    s.once("error", (e) => {
      clearTimeout(t);
      reject(new GalatSmtp(`Sambungan SMTP gagal: ${e.message}`, true));
    });
  });
}

export async function kirimEmailSmtp(c: KonfigSmtp, e: Email): Promise<void> {
  const batas = c.batasWaktuMs ?? 15_000;
  const socket = await sambung(c, batas);
  const sesi = new Sesi(socket);
  let terenkripsi = c.secure;
  const nama = alamatSaja(c.from).split("@")[1] ?? "presta.local";
  try {
    const sapa = await sesi.baca(batas);
    if (sapa.kode !== 220) throw new GalatSmtp(`Server SMTP menolak sambungan: ${sapa.kode}`, true);
    let ehlo = await sesi.perintah(`EHLO ${nama}`, [250], batas);
    if (!terenkripsi && ehlo.baris.some((b) => /^STARTTLS\b/i.test(b))) {
      await sesi.perintah("STARTTLS", [220], batas);
      sesi.lepas();
      const aman = await new Promise<tls.TLSSocket>((resolve, reject) => {
        const s = tls.connect({ socket: socket as net.Socket, servername: c.host }, () => resolve(s));
        s.once("error", (err) => reject(new GalatSmtp(`STARTTLS gagal: ${err.message}`, true)));
      });
      sesi.pasang(aman);
      terenkripsi = true;
      ehlo = await sesi.perintah(`EHLO ${nama}`, [250], batas);
    }
    if (c.user && c.pass) {
      if (!terenkripsi && !c.izinkanTanpaTls) throw new GalatSmtp("Server SMTP tidak mendukung TLS; sandi tidak dikirim.", false);
      const auth = ehlo.baris.find((b) => /^AUTH\b/i.test(b)) ?? "";
      if (/\bPLAIN\b/i.test(auth)) {
        await sesi.perintah(`AUTH PLAIN ${Buffer.from(`\0${c.user}\0${c.pass}`, "utf8").toString("base64")}`, [235], batas, "AUTH");
      } else {
        await sesi.perintah("AUTH LOGIN", [334], batas, "AUTH");
        await sesi.perintah(Buffer.from(c.user, "utf8").toString("base64"), [334], batas, "AUTH");
        await sesi.perintah(Buffer.from(c.pass, "utf8").toString("base64"), [235], batas, "AUTH");
      }
    }
    await sesi.perintah(`MAIL FROM:<${alamatSaja(c.from)}>`, [250], batas, "MAIL FROM");
    await sesi.perintah(`RCPT TO:<${alamatSaja(e.ke)}>`, [250, 251], batas, "RCPT TO");
    await sesi.perintah("DATA", [354], batas);
    const mime = susunMime(c, e).split(CRLF).map((b) => (b.startsWith(".") ? `.${b}` : b)).join(CRLF);
    await sesi.perintah(`${mime}${CRLF}.`, [250], batas, "isi pesan");
    await sesi.perintah("QUIT", [221], batas).catch(() => undefined);
  } finally {
    sesi.socket.destroy();
  }
}
