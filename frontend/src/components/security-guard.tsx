"use client";

import { useEffect, useState } from "react";

const EDITABLE_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (EDITABLE_TAGS.has(target.tagName)) return true;
  return target.isContentEditable;
}

/**
 * Proteksi antarmuka klien terhadap inspeksi DevTools dan scraping dasar:
 * - Memblokir pintasan DevTools (F12, Ctrl/Cmd+Shift+I/J/C/K, Ctrl/Cmd+U, Ctrl/Cmd+S).
 * - Memblokir klik kanan di luar kolom input formulir.
 * - Mendeteksi jendela DevTools yang dibuka di desktop dan menampilkan tirai pengaman
 *   (tidak memicu false-positive pada layar sentuh/keyboard mobile).
 */
export function SecurityGuard() {
  const [devtoolsOpen, setDevtoolsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    // Peringatan singkat di konsol bila tetap dibuka sebelum halaman dimuat.
    try {
      console.log(
        "%cPERINGATAN KEAMANAN — SMK TIARA NUSA ONE",
        "color:#dc2626;font-size:18px;font-weight:800;",
      );
      console.log(
        "%cAkses konsol pengembang dibatasi untuk melindungi data sekolah dan sesi SSO.",
        "color:#334155;font-size:12px;",
      );
    } catch {
      // Abaikan bila konsol tidak tersedia.
    }

    const onContextMenu = (e: MouseEvent) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = (e.key ?? "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // F12
      if (e.key === "F12") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Ctrl/Cmd + Shift + I / J / C / K
      if (mod && e.shiftKey && (key === "i" || key === "j" || key === "c" || key === "k")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Cmd + Option + I / J / C (macOS Safari/Chrome)
      if (e.metaKey && e.altKey && (key === "i" || key === "j" || key === "c")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Ctrl/Cmd + U (View Source) atau Ctrl/Cmd + S (Save Page)
      if (mod && (key === "u" || key === "s")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onDragStart = (e: DragEvent) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
      }
    };

    const checkDockedDevtools = () => {
      // Jangan pernah memblokir layar sentuh/mobile (address bar & virtual keyboard mengubah innerHeight).
      const isCoarse = window.matchMedia("(pointer: coarse)").matches;
      if (isCoarse || window.innerWidth < 768) {
        setDevtoolsOpen(false);
        return;
      }
      const zoom = window.devicePixelRatio || 1;
      const widthGap = window.outerWidth - window.innerWidth;
      const heightGap = window.outerHeight - window.innerHeight;
      const threshold = zoom > 1.35 ? 240 : 185;
      const open = widthGap > threshold || heightGap > threshold + 60;
      setDevtoolsOpen(open);
    };

    document.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("dragstart", onDragStart);
    window.addEventListener("resize", checkDockedDevtools);
    const interval = window.setInterval(checkDockedDevtools, 1200);
    checkDockedDevtools();

    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("resize", checkDockedDevtools);
      window.clearInterval(interval);
    };
  }, []);

  if (!devtoolsOpen) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Proteksi Keamanan Portal SMK Tiara Nusa One"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        background: "rgba(9, 17, 29, 0.94)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        color: "#ffffff",
        textAlign: "center",
      }}
    >
      <div
        style={{
          maxWidth: "420px",
          width: "100%",
          borderRadius: "24px",
          padding: "28px 24px",
          background: "rgba(255, 255, 255, 0.08)",
          border: "1px solid rgba(255, 255, 255, 0.18)",
          boxShadow: "0 24px 54px rgba(0, 0, 0, 0.5)",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "11px",
            fontWeight: 700,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#93c5fd",
          }}
        >
          SMK Tiara Nusa One · Proteksi Portal
        </p>
        <h2 style={{ margin: "10px 0 0", fontSize: "20px", fontWeight: 800 }}>
          Developer Tools Terdeteksi
        </h2>
        <p style={{ margin: "10px 0 0", fontSize: "14px", lineHeight: 1.6, color: "rgba(255,255,255,0.82)" }}>
          Tutup jendela Inspect / Developer Tools pada browser Anda untuk melanjutkan akses ke layanan sekolah secara aman.
        </p>
      </div>
    </div>
  );
}
