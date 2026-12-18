'use client';

import { useCallback, useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";

const KartuLanyard = dynamic(() => import("./kartu-lanyard").then(m => m.KartuLanyard), { ssr: false });

type IconProps = { size?: number; weight?: string; "aria-hidden"?: boolean | "true" };
// Ikon Phosphor (MIT) disalin sebagai path SVG karena aplikasi ini tidak memakai paket ikon.
function svgIcon(d: string) {
  return function Icon({ size = 16, ...rest }: IconProps) {
    return (
      <svg width={size} height={size} viewBox="0 0 256 256" fill="currentColor" aria-hidden={rest["aria-hidden"] ?? true}>
        <path d={d} />
      </svg>
    );
  };
}
const Camera = svgIcon("M208,56H180.28L166.65,35.56A8,8,0,0,0,160,32H96a8,8,0,0,0-6.65,3.56L75.71,56H48A24,24,0,0,0,24,80V192a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V80A24,24,0,0,0,208,56Zm8,136a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H80a8,8,0,0,0,6.66-3.56L100.28,48h55.43l13.63,20.44A8,8,0,0,0,176,72h32a8,8,0,0,1,8,8ZM128,88a44,44,0,1,0,44,44A44.05,44.05,0,0,0,128,88Zm0,72a28,28,0,1,1,28-28A28,28,0,0,1,128,160Z");
const Trash = svgIcon("M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z");
const SignOut = svgIcon("M120,216a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V40a8,8,0,0,1,8-8h64a8,8,0,0,1,0,16H56V208h56A8,8,0,0,1,120,216Zm109.66-93.66-40-40a8,8,0,0,0-11.32,11.32L204.69,120H112a8,8,0,0,0,0,16h92.69l-26.35,26.34a8,8,0,0,0,11.32,11.32l40-40A8,8,0,0,0,229.66,122.34Z");

const PROFILE_API = "/api/v1/profil";
const SITE_NAME = "Humanis Insight";
const LOGOUT_ACTION = "/api/v1/session";

const PHOTO_EVENT = "humanis:photo-changed";

export function notifyPhotoChanged(photoVersion?: number | null) {
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(PHOTO_EVENT, { detail: { photoVersion } }));
    }
  } catch {
    // Abaikan jika CustomEvent tidak tersedia.
  }
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("humanis-profile-photo");
      ch.postMessage({ type: "photo-updated", photoVersion, at: Date.now() });
      ch.close();
    }
  } catch {
    // Abaikan jika BroadcastChannel tidak didukung browser.
  }
}

/**
 * Avatar, penanda online, dan foto profil Humanis Insight.
 * - Foto disimpan di Humanis Insight sendiri (/api/v1/profil/foto) dan hanya bisa diubah oleh sesi SSO Humanis.
 * - Titik hijau berkedip = sesi SSO aktif dan perangkat tersambung internet; abu-abu = perangkat offline.
 */
type ProfileState = { sso: boolean; photoVersion: number | null; photoAvailable: boolean };
const EMPTY: ProfileState = { sso: false, photoVersion: null, photoAvailable: false };

/** Peran tidak ditampilkan ulang bila sama dengan nama (mis. akun bernama "Kepala Sekolah"). */
export function distinctRole(name: string, role: string): string {
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return norm(name) === norm(role) ? "" : role;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const firstWord = words[0];
  if (!firstWord) return "?";
  const first = firstWord[0] ?? "";
  const lastWord = words[words.length - 1];
  const last = words.length > 1 ? (lastWord?.[0] ?? "") : (firstWord[1] ?? "");
  return (first + last).toUpperCase();
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
}

export function useProfile(enabled: boolean) {
  const [state, setState] = useState<ProfileState>(EMPTY);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => {
      fetch(PROFILE_API, { cache: "no-store", credentials: "same-origin" })
        .then(r => (r.ok ? r.json() : null))
        .then((data: ProfileState | null) => {
          if (alive && data) {
            setState({
              sso: Boolean(data.sso),
              photoVersion: data.photoVersion ?? null,
              photoAvailable: data.photoAvailable !== false,
            });
          }
        })
        .catch(() => undefined);
    };
    load();

    const applyUpdate = (photoVersion?: number | null) => {
      if (!alive) return;
      if (photoVersion !== undefined) {
        setState(prev => ({ ...prev, sso: true, photoVersion }));
      } else {
        load();
      }
    };

    const onWindowEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ photoVersion?: number | null }>).detail;
      applyUpdate(detail?.photoVersion);
    };
    window.addEventListener(PHOTO_EVENT, onWindowEvent);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("humanis-profile-photo");
        channel.onmessage = (ev: MessageEvent<{ photoVersion?: number | null }>) => {
          applyUpdate(ev.data?.photoVersion);
        };
      }
    } catch {
      channel = null;
    }

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 15_000);

    return () => {
      alive = false;
      window.removeEventListener(PHOTO_EVENT, onWindowEvent);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.clearInterval(poll);
      channel?.close();
    };
  }, [enabled]);
  return [state, setState] as const;
}

export function Avatar({
  name,
  photoVersion,
  size,
  presence,
}: {
  name: string;
  photoVersion: number | null;
  size: "sm" | "md" | "lg";
  presence: "online" | "offline" | null;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [photoVersion]);
  const showPhoto = photoVersion !== null && !broken;
  return (
    <span className={`avatar avatar-${size}`}>
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto pribadi dari API ber-sesi, bukan aset statis
        <img src={`${PROFILE_API}/foto?v=${photoVersion}`} alt="" onError={() => setBroken(true)} />
      ) : (
        <span className="avatar-initials" aria-hidden="true">{initialsOf(name)}</span>
      )}
      {presence ? <span className={`presence-dot is-${presence}`} aria-hidden="true" /> : null}
    </span>
  );
}

function presenceLabel(presence: "online" | "offline" | null) {
  if (presence === "online") return "Online";
  if (presence === "offline") return "Offline, periksa koneksi internet";
  return null;
}

/** Kecilkan ke 256 x 256 (potong tengah) dan ubah ke WebP; sekaligus membuang metadata EXIF seperti lokasi. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  bitmap.close?.();
  const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!jpeg) throw new Error("encode");
  return jpeg;
}

export function SidebarProfile({
  name,
  role,
  profile,
  presence,
}: {
  name: string;
  role: string;
  profile: ProfileState;
  presence: "online" | "offline" | null;
}) {
  const label = presenceLabel(presence);
  return (
    <div className="sidebar-profile">
      <Avatar name={name} photoVersion={profile.photoVersion} size="lg" presence={presence} />
      <div className="sidebar-profile-text">
        <strong className="sidebar-profile-name">{name}</strong>
        {distinctRole(name, role) ? <span className="sidebar-profile-role">{distinctRole(name, role)}</span> : null}
        {label ? (
          <span className={`sidebar-profile-status is-${presence}`}>
            <span className="pm-sr-only">Status: </span>
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function useProfileShell(preview: boolean) {
  const [profile, setProfile] = useProfile(!preview);
  const online = useOnline();
  const presence: "online" | "offline" | null = preview || !profile.sso ? null : online ? "online" : "offline";
  return { profile, setProfile, presence };
}

export function AccountMenu({
  name,
  role,
  preview,
  profile,
  setProfile,
  presence,
  onLogout,
  placement = "down",
}: {
  name: string;
  role: string;
  preview: boolean;
  onLogout?: () => void;
  placement?: "down" | "up";
  profile: ProfileState;
  setProfile: (next: ProfileState) => void;
  presence: "online" | "offline" | null;
}) {
  const [open, setOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const label = presenceLabel(presence);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        // Ketukan untuk menutup panel tidak boleh ikut membuka tautan atau tombol di bawahnya.
        const swallow = (ev: MouseEvent) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        document.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 600);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className={`account-menu${placement === "up" ? " is-up" : ""}`} ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="account-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Menu akun ${name}${distinctRole(name, role) ? `, ${distinctRole(name, role)}` : ""}${label ? `, ${label}` : ""}`}
        onClick={() => setOpen(v => !v)}
      >
        <span className="account-trigger-meta" aria-hidden="true">
          <span className="app-account-name">{name}</span>
          {distinctRole(name, role) ? <span className="app-account-role">{distinctRole(name, role)}</span> : null}
        </span>
        <Avatar name={name} photoVersion={profile.photoVersion} size="sm" presence={presence} />
      </button>

      <div id={menuId} className="account-panel" hidden={!open}>
        <div className="account-panel-head">
          <Avatar name={name} photoVersion={profile.photoVersion} size="md" presence={presence} />
          <div>
            <strong>{name}</strong>
            {distinctRole(name, role) ? <span>{distinctRole(name, role)}</span> : null}
            {label ? <span className={`account-panel-status is-${presence}`}>{label}</span> : null}
          </div>
        </div>
        <ul className="account-panel-list">
          {preview ? (
            <li>
              <Link href="/masuk" className="account-item">Halaman masuk</Link>
            </li>
          ) : (
            <>
              <li>
                <button
                  type="button"
                  className="account-item"
                  disabled={!profile.sso}
                  onClick={() => {
                    setOpen(false);
                    setDialogOpen(true);
                  }}
                >
                  <Camera size={17} weight="regular" aria-hidden="true" />
                  <span>{profile.photoVersion ? "Kartu Lanyard & ubah foto" : "Buka kartu Lanyard & foto"}</span>
                </button>
                {!profile.sso ? <p className="account-item-note">Foto profil bisa diubah setelah masuk lewat SSO Humanis</p> : null}
              </li>
              <li>
                <Link href="/akun" className="account-item" onClick={() => setOpen(false)}>
                  <span>Pengaturan akun &amp; profil</span>
                </Link>
              </li>
              <li>
                {onLogout ? (
                  <button type="button" className="account-item account-item-out" onClick={onLogout}>
                    <SignOut size={17} weight="regular" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                ) : (
                  <form method="post" action={LOGOUT_ACTION}>
                    <button type="submit" className="account-item account-item-out">
                      <SignOut size={17} weight="regular" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </form>
                )}
              </li>
            </>
          )}
        </ul>
      </div>

      {dialogOpen ? (
        <PhotoDialog
          name={name}
          role={role}
          profile={profile}
          onClose={() => {
            setDialogOpen(false);
            buttonRef.current?.focus();
          }}
          onSaved={photoVersion => setProfile({ ...profile, photoVersion })}
        />
      ) : null}
    </div>
  );
}

function PhotoDialog({
  name,
  role,
  profile,
  onClose,
  onSaved,
}: {
  name: string;
  role: string;
  profile: ProfileState;
  onClose: () => void;
  onSaved: (photoVersion: number | null) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal?.();
  }, []);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const choose = useCallback(async (file: File | undefined) => {
    setMessage(null);
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setMessage({ tone: "error", text: "Format foto harus JPG, PNG, atau WebP" });
      return;
    }
    if (file.size > 15_000_000) {
      setMessage({ tone: "error", text: "Foto terlalu besar, pilih foto di bawah 15 MB" });
      return;
    }
    try {
      const small = await shrink(file);
      setBlob(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      setMessage({ tone: "error", text: "Foto tidak bisa dibaca, coba foto lain" });
    }
  }, []);

  async function save() {
    if (!blob) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`${PROFILE_API}/foto`, { method: "PUT", headers: { "content-type": blob.type }, body: blob, credentials: "same-origin" });
      const data = (await res.json().catch(() => null)) as { photoVersion?: number; error?: string } | null;
      if (!res.ok || !data?.photoVersion) throw new Error(data?.error || "Foto belum tersimpan, coba lagi");
      onSaved(data.photoVersion);
      notifyPhotoChanged(data.photoVersion);
      setMessage({ tone: "ok", text: "Foto profil tersimpan & langsung tersinkronisasi" });
      setBlob(null);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Foto belum tersimpan, coba lagi" });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`${PROFILE_API}/foto`, { method: "DELETE", credentials: "same-origin" });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || "Foto belum terhapus, coba lagi");
      onSaved(null);
      notifyPhotoChanged(null);
      setPreview(null);
      setBlob(null);
      setMessage({ tone: "ok", text: "Foto profil dihapus" });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Foto belum terhapus, coba lagi" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="photo-dialog"
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="photo-dialog-body has-kartu">
        <h2 id={titleId}>Foto & kartu profil</h2>
        <p className="photo-dialog-sub">Tersinkron otomatis ke seluruh portal SSO SMK Tiara Nusa One dan struktur sekolah {SITE_NAME}. Format JPG, PNG, atau WebP.</p>
        <KartuLanyard
          nama={name}
          peran={role}
          situs={SITE_NAME}
          fotoUrl={preview ?? (profile.photoVersion ? `${PROFILE_API}/foto?v=${profile.photoVersion}` : null)}
          logoUrl="/logo-tiara-nusa.webp"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="pm-sr-only"
          id={`${titleId}-file`}
          onChange={e => {
            void choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {message ? (
          <p className={`photo-dialog-msg is-${message.tone}`} role={message.tone === "error" ? "alert" : "status"}>
            {message.text}
          </p>
        ) : null}
        <div className="photo-dialog-actions">
          <button type="button" className="pm-btn pm-btn-secondary" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Camera size={16} weight="regular" aria-hidden="true" />
            Pilih foto
          </button>
          <button type="button" className="pm-btn pm-btn-primary" onClick={save} disabled={!blob || busy} aria-busy={busy}>
            {busy ? "Menyimpan" : "Simpan foto"}
          </button>
        </div>
        <div className="photo-dialog-foot">
          {profile.photoVersion ? (
            <button type="button" className="photo-dialog-remove" onClick={remove} disabled={busy}>
              <Trash size={15} weight="regular" aria-hidden="true" />
              Hapus foto
            </button>
          ) : <span />}
          <button type="button" className="photo-dialog-close" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </dialog>
  );
}
