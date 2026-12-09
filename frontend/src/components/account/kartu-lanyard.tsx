"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import "./kartu-lanyard.css";

/**
 * Kartu identitas 3D (Lanyard dari React Bits) untuk pengaturan profil.
 * Sisi depan digambar di kanvas dari foto profil, nama, peran, dan logo SMK Tiara Nusa One;
 * tali lanyard bergambar logo sekolah. Saat foto baru dipilih, fotoUrl berubah dan kartu langsung
 * digambar ulang (belum perlu disimpan). three.js baru dimuat ketika kartu ini tampil.
 */
const Lanyard = lazy(() => import("./lanyard/Lanyard"));

type Props = {
  nama: string;
  peran: string;
  situs: string;
  /** URL foto (blob: saat pratinjau, atau /api/.../foto?v= setelah tersimpan). null = inisial. */
  fotoUrl: string | null;
  logoUrl: string;
  tinggi?: number;
};

const NAVY = "#0f2547";
const BIRU = "#1d4ed8";
const W = 1024;
const H = 1440;
// Lubang tali kartu (CARD_SIZES portrait 1.6 x 2.25, slot 0.34 x 0.07 di 0.13 dari atas).
const SLOT_Y = Math.round((0.13 / 2.25) * H);

function muatGambar(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function inisial(nama: string) {
  const k = nama.trim().split(/\s+/).filter(Boolean);
  if (!k.length) return "?";
  return ((k[0]?.[0] ?? "") + (k.length > 1 ? (k[k.length - 1]?.[0] ?? "") : (k[0]?.[1] ?? ""))).toUpperCase();
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function logoBulat(ctx: CanvasRenderingContext2D, logo: HTMLImageElement | null, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + r * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (logo) cover(ctx, logo, cx - r, cy - r, r * 2, r * 2);
  else {
    ctx.fillStyle = BIRU;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
}

/** Teks satu baris yang mengecil sampai muat. */
function teksMuat(ctx: CanvasRenderingContext2D, teks: string, x: number, y: number, maks: number, berat: number, ukuran: number, font: string) {
  let u = ukuran;
  ctx.font = `${berat} ${u}px ${font}`;
  while (ctx.measureText(teks).width > maks && u > 22) {
    u -= 2;
    ctx.font = `${berat} ${u}px ${font}`;
  }
  ctx.fillText(teks, x, y);
}

/** Pecah nama panjang jadi paling banyak dua baris. */
function duaBaris(ctx: CanvasRenderingContext2D, teks: string, maks: number): string[] {
  if (ctx.measureText(teks).width <= maks) return [teks];
  const kata = teks.split(/\s+/);
  let a = "";
  let i = 0;
  for (; i < kata.length; i += 1) {
    const coba = a ? `${a} ${kata[i]}` : kata[i]!;
    if (ctx.measureText(coba).width > maks && a) break;
    a = coba;
  }
  const b = kata.slice(i).join(" ");
  return b ? [a, b] : [a];
}

function gambarDepan(p: { nama: string; peran: string; situs: string; foto: HTMLImageElement | null; logo: HTMLImageElement | null; font: string }) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Kepala biru bergradasi dengan logo dan nama sekolah (di bawah lubang tali).
  const g = ctx.createLinearGradient(0, 0, W, 300);
  g.addColorStop(0, NAVY);
  g.addColorStop(1, BIRU);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 300);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.arc(W - 90, 40, 230, 0, Math.PI * 2);
  ctx.fill();
  logoBulat(ctx, p.logo, 128, 214, 52);
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  teksMuat(ctx, "SMK TIARA NUSA ONE", 204, 204, 560, 800, 46, p.font);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  teksMuat(ctx, "Kartu Warga Sekolah", 204, 250, 560, 600, 30, p.font);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  teksMuat(ctx, p.situs.toUpperCase(), W - 60, SLOT_Y + 14, 300, 800, 26, p.font);

  // Tanda air logo samar.
  if (p.logo) {
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.beginPath();
    ctx.arc(W - 150, H - 330, 220, 0, Math.PI * 2);
    ctx.clip();
    cover(ctx, p.logo, W - 370, H - 550, 440, 440);
    ctx.restore();
  }

  // Foto.
  const fw = 560;
  const fh = 640;
  const fx = (W - fw) / 2;
  const fy = 350;
  ctx.save();
  ctx.shadowColor = "rgba(15,37,71,0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  rrect(ctx, fx - 10, fy - 10, fw + 20, fh + 20, 44);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
  ctx.save();
  rrect(ctx, fx, fy, fw, fh, 36);
  ctx.clip();
  if (p.foto) {
    cover(ctx, p.foto, fx, fy, fw, fh);
  } else {
    const gf = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
    gf.addColorStop(0, "#e8efff");
    gf.addColorStop(1, "#c7d7fe");
    ctx.fillStyle = gf;
    ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = BIRU;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 220px ${p.font}`;
    ctx.fillText(inisial(p.nama), W / 2, fy + fh / 2 + 6);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();

  // Nama dan peran.
  ctx.textAlign = "center";
  ctx.fillStyle = NAVY;
  ctx.font = `800 66px ${p.font}`;
  const baris = duaBaris(ctx, p.nama.trim() || "Pengguna", 900);
  let y = 1092;
  for (const b of baris) {
    teksMuat(ctx, b, W / 2, y, 900, 800, baris.length > 1 ? 56 : 66, p.font);
    y += baris.length > 1 ? 64 : 0;
  }
  ctx.fillStyle = "#475467";
  teksMuat(ctx, p.peran, W / 2, baris.length > 1 ? y + 28 : 1162, 860, 600, 38, p.font);

  // Kaki kartu.
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, H - 110, W, 110);
  ctx.fillStyle = BIRU;
  ctx.fillRect(0, H - 116, W, 6);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  teksMuat(ctx, `${p.situs} · Masuk lewat SSO Humanis Insight`, W / 2, H - 46, 900, 600, 30, p.font);
  return c;
}

function gambarBelakang(p: { situs: string; logo: HTMLImageElement | null; font: string }) {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, BIRU);
  g.addColorStop(0.55, NAVY);
  g.addColorStop(1, "#091833");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 3;
  for (let r = 160; r < 1300; r += 110) {
    ctx.beginPath();
    ctx.arc(W / 2, 620, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  logoBulat(ctx, p.logo, W / 2, 620, 210);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  teksMuat(ctx, "SMK Tiara Nusa One", W / 2, 960, 880, 800, 70, p.font);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  teksMuat(ctx, p.situs, W / 2, 1030, 880, 600, 40, p.font);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  teksMuat(ctx, "Kartu ini hanya tampilan profil di aplikasi sekolah.", W / 2, H - 120, 880, 500, 28, p.font);
  return c;
}

/** Gambar tali: logo + nama sekolah berulang di atas biru tua. Tinggi gambar = lebar tali. */
function gambarTali(p: { logo: HTMLImageElement | null; font: string }) {
  const tinggi = 192;
  const lebar = 1180;
  const c = document.createElement("canvas");
  c.width = lebar;
  c.height = tinggi;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, lebar, tinggi);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  for (let x = 0; x < lebar; x += 6) ctx.fillRect(x, 0, 1, tinggi);
  ctx.fillStyle = BIRU;
  ctx.fillRect(0, 12, lebar, 6);
  ctx.fillRect(0, tinggi - 18, lebar, 6);
  logoBulat(ctx, p.logo, 110, tinggi / 2, 52);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  teksMuat(ctx, "SMK TIARA NUSA ONE", 190, tinggi / 2 + 3, 520, 800, 58, p.font);
  logoBulat(ctx, p.logo, 820, tinggi / 2, 52);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  teksMuat(ctx, "TINUS", 900, tinggi / 2 + 3, 260, 800, 58, p.font);
  return c;
}

export function KartuLanyard({ nama, peran, situs, fotoUrl, logoUrl, tinggi = 440 }: Props) {
  const [gambar, setGambar] = useState<{ depan: string; belakang: string; tali: string } | null>(null);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    try {
      const c = document.createElement("canvas");
      setWebgl(Boolean(c.getContext("webgl2") || c.getContext("webgl")));
    } catch {
      setWebgl(false);
    }
  }, []);

  const lama = useRef<string[]>([]);

  useEffect(() => {
    let hidup = true;
    const font = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    const keUrl = (c: HTMLCanvasElement, tipe: string) =>
      new Promise<string>((resolve, reject) => c.toBlob((b) => (b ? resolve(URL.createObjectURL(b)) : reject(new Error("kanvas"))), tipe, 0.92));
    void Promise.all([muatGambar(fotoUrl), muatGambar(logoUrl)])
      .then(async ([foto, logo]) => {
        const [depan, belakang, tali] = await Promise.all([
          keUrl(gambarDepan({ nama, peran, situs, foto, logo, font }), "image/jpeg"),
          keUrl(gambarBelakang({ situs, logo, font }), "image/jpeg"),
          keUrl(gambarTali({ logo, font }), "image/png"),
        ]);
        if (!hidup) {
          [depan, belakang, tali].forEach((u) => URL.revokeObjectURL(u));
          return;
        }
        // URL lama dilepas setelah Lanyard sempat memuat gambar baru.
        const dilepas = lama.current;
        lama.current = [depan, belakang, tali];
        window.setTimeout(() => dilepas.forEach((u) => URL.revokeObjectURL(u)), 4000);
        setGambar({ depan, belakang, tali });
      })
      .catch(() => hidup && setGambar(null));
    return () => {
      hidup = false;
    };
  }, [nama, peran, situs, fotoUrl, logoUrl]);

  useEffect(() => () => lama.current.forEach((u) => URL.revokeObjectURL(u)), []);

  return (
    <figure className="kartu-stage" style={{ height: tinggi }} aria-label={`Kartu profil ${nama}, ${peran}`}>
      {webgl ? (
        gambar ? (
          <Suspense fallback={<div className="kartu-muat" aria-hidden="true" />}>
            <Lanyard
              frontImage={gambar.depan}
              backImage={gambar.belakang}
              strapImage={gambar.tali}
              imageFit="cover"
              cardColor="#ffffff"
              orientation="portrait"
              finish="glossy"
              cornerRadius={0.3}
              size={0.62}
              anchor="center"
              strapLength={0.42}
              strapColor={NAVY}
              strapWidth={0.65}
              metal="silver"
              gravity={1}
              damping={0.5}
              elasticity={0.5}
              breeze={0.5}
              interactive
              intro
            />
          </Suspense>
        ) : (
          <div className="kartu-muat" aria-hidden="true" />
        )
      ) : gambar ? (
        // eslint-disable-next-line @next/next/no-img-element -- cadangan tanpa WebGL: gambar kartu datar
        <img className="kartu-datar" src={gambar.depan} alt="" />
      ) : null}
      <figcaption className="kartu-hint">{webgl ? "Seret kartunya · klik untuk membalik" : "Tampilan kartu profil"}</figcaption>
    </figure>
  );
}
