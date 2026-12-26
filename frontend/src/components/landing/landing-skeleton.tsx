"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau aplikasi" }: { label?: string }) {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = window.setTimeout(() => setPhase("fading"), reduce ? 250 : 650);
    const t2 = window.setTimeout(() => setPhase("hidden"), reduce ? 400 : 950);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        background: "linear-gradient(180deg, #e7edf6 0%, #f5f7fb 100%)",
        padding: "clamp(14px, 3vw, 32px) clamp(16px, 5vw, 72px)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 24,
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 280ms ease-out",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes tn-skel-shimmer { to { background-position-x: -220%; } }
        .tn-skel-box {
          background: linear-gradient(105deg, #cbd5e1 25%, #f8fafc 45%, #cbd5e1 65%);
          background-size: 220% 100%;
          animation: tn-skel-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .tn-skel-box { animation: none; background: #cbd5e1; }
        }
      `}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 14px", borderRadius: 16, background: "rgba(255,255,255,0.78)" }}>
          <div className="tn-skel-box" style={{ width: 34, height: 34, borderRadius: 10 }} />
          <div className="tn-skel-box" style={{ width: 96, height: 18, borderRadius: 6 }} />
          <div className="tn-skel-box" style={{ width: 52, height: 12, borderRadius: 5 }} />
          <div className="tn-skel-box" style={{ width: 52, height: 12, borderRadius: 5 }} />
        </div>
        <div className="tn-skel-box" style={{ width: 112, height: 38, borderRadius: 12 }} />
      </div>

      <div style={{ display: "grid", gap: 18, maxWidth: 960, width: "100%", margin: "0 auto" }}>
        <div className="tn-skel-box" style={{ width: 148, height: 26, borderRadius: 999 }} />
        <div className="tn-skel-box" style={{ width: "min(620px, 88%)", height: 48, borderRadius: 14 }} />
        <div className="tn-skel-box" style={{ width: "min(460px, 76%)", height: 18, borderRadius: 7 }} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12, marginTop: 8 }}>
          <div className="tn-skel-box" style={{ height: 96, borderRadius: 16 }} />
          <div className="tn-skel-box" style={{ height: 96, borderRadius: 16 }} />
          <div className="tn-skel-box" style={{ height: 96, borderRadius: 16 }} />
        </div>
        <div className="tn-skel-box" style={{ height: 140, borderRadius: 18 }} />
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
        <div className="tn-skel-box" style={{ width: 160, height: 42, borderRadius: 12 }} />
        <div className="tn-skel-box" style={{ width: 160, height: 42, borderRadius: 12 }} />
      </div>
    </div>
  );
}
