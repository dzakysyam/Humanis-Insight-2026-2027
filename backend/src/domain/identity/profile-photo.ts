/** Galat dengan kode status HTTP untuk rute foto profil. */
export class PhotoError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

/**
 * Foto profil milik website Humanis Insight sendiri (bukan foto pusat Humanis).
 * Hanya sesi yang masuk lewat SSO Humanis yang boleh mengunggah, mengganti, atau menghapus.
 * Browser mengecilkan foto ke 256 x 256 WebP sebelum dikirim; server tetap memeriksa ukuran dan isi berkas.
 */
export const PHOTO_MAX_BYTES = 1_000_000;
export type PhotoMime = "image/jpeg" | "image/png" | "image/webp";
export type ProfilePhoto = { subject: string; mime: PhotoMime; bytes: Uint8Array; updatedAt: Date };
export type ProfilePhotoMeta = { subject: string; updatedAt: Date };

export interface ProfilePhotoStore {
  meta(subject: string): Promise<ProfilePhotoMeta | null>;
  listMeta(): Promise<readonly ProfilePhotoMeta[]>;
  get(subject: string): Promise<ProfilePhoto | null>;
  put(subject: string, mime: PhotoMime, bytes: Uint8Array): Promise<ProfilePhotoMeta>;
  remove(subject: string): Promise<void>;
}

/** Jenis berkas dibaca dari byte awal, bukan dari nama berkas atau header yang dikirim browser. */
export function sniffPhoto(bytes: Uint8Array): PhotoMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return "image/png";
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return "image/webp";
  return null;
}

export function validatePhoto(bytes: Uint8Array): PhotoMime {
  if (bytes.length === 0) throw new PhotoError(400, "Pilih foto terlebih dahulu");
  if (bytes.length > PHOTO_MAX_BYTES) throw new PhotoError(413, "Ukuran foto maksimal 1 MB");
  const mime = sniffPhoto(bytes);
  if (!mime) throw new PhotoError(415, "Format foto harus JPG, PNG, atau WebP");
  return mime;
}

/** Hanya sesi SSO yang boleh mengubah foto. */
export function assertSsoSession(sso: boolean) {
  if (!sso) throw new PhotoError(403, "Foto profil hanya bisa diubah setelah masuk lewat SSO Humanis");
}

export class MemoryPhotoStore implements ProfilePhotoStore {
  rows = new Map<string, ProfilePhoto>();
  async meta(subject: string) {
    const row = this.rows.get(subject);
    return row ? { subject, updatedAt: row.updatedAt } : null;
  }
  async listMeta() {
    return Array.from(this.rows.values(), ({ subject, updatedAt }) => ({ subject, updatedAt }));
  }
  async get(subject: string) {
    return this.rows.get(subject) ?? null;
  }
  async put(subject: string, mime: PhotoMime, bytes: Uint8Array) {
    const updatedAt = new Date();
    this.rows.set(subject, { subject, mime, bytes, updatedAt });
    return { subject, updatedAt };
  }
  async remove(subject: string) {
    this.rows.delete(subject);
  }
}

/**
 * Baca badan permintaan dengan batas ukuran. Berhenti membaca begitu melewati batas, jadi unggahan
 * tanpa Content-Length (chunked) tidak bisa membanjiri memori server.
 */
export async function readBodyLimited(request: Request, max = PHOTO_MAX_BYTES): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length") || "0");
  if (declared > max) throw new PhotoError(413, "Ukuran foto maksimal 1 MB");
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      throw new PhotoError(413, "Ukuran foto maksimal 1 MB");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}
