"use client";

import { useEffect, useState } from "react";

export function LandingSkeletonOverlay({ label = "Memuat pratinjau Humanis Insight" }: { label?: string }) {
  const [phase, setPhase] = useState<"visible" | "fading" | "hidden">("visible");

  useEffect(() => {
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t1 = window.setTimeout(() => setPhase("fading"), reduce ? 120 : 240);
    const t2 = window.setTimeout(() => setPhase("hidden"), reduce ? 240 : 440);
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
        background: "linear-gradient(180deg, #102442 0%, #17345e 52%, #f4f6fa 52%, #f4f6fa 100%)",
        padding: "20px clamp(16px, 5vw, 64px) 28px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 24,
        opacity: phase === "fading" ? 0 : 1,
        pointerEvents: phase === "fading" ? "none" : "auto",
        transition: "opacity 260ms ease-out",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes hi-shimmer { to { background-position-x: -220%; } }
        .hi-sk-navy {
          background: linear-gradient(105deg, #1a3866 25%, #2a5494 45%, #1a3866 65%);
          background-size: 220% 100%;
          animation: hi-shimmer 1.5s ease-in-out infinite;
        }
        .hi-sk-orange {
          background: linear-gradient(105deg, #b84a1c 25%, #ec6e38 45%, #b84a1c 65%);
          background-size: 220% 100%;
          animation: hi-shimmer 1.5s ease-in-out infinite;
        }
        .hi-sk-card {
          background: linear-gradient(105deg, #dde4ef 25%, #ffffff 45%, #dde4ef 65%);
          background-size: 220% 100%;
          animation: hi-shimmer 1.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .hi-sk-navy { animation: none; background: #1a3866; }
          .hi-sk-orange { animation: none; background: #b84a1c; }
          .hi-sk-card { animation: none; background: #dde4ef; }
        }
      `}</style>

      {/* Centered ScrollExpand frame matching 52% width, 24px radius */}
      <div style={{ display: "grid", justifyItems: "center", gap: 14, maxWidth: 820, width: "100%", margin: "12px auto 0" }}>
        <div className="hi-sk-navy" style={{ width: "min(460px, 82vw)", height: "min(220px, 30vh)", borderRadius: 24, border: "1px solid rgba(255,255,255,0.16)" }} />
        <div className="hi-sk-navy" style={{ width: 220, height: 24, borderRadius: 999 }} />
        <div className="hi-sk-navy" style={{ width: "min(540px, 86%)", height: 42, borderRadius: 12 }} />
        <div style={{ display: "flex", gap: 12 }}>
          <div className="hi-sk-orange" style={{ width: 152, height: 44, borderRadius: 999 }} />
          <div className="hi-sk-navy" style={{ width: 164, height: 44, borderRadius: 999 }} />
        </div>
      </div>

      {/* 3 CORE_FEATURES neomorphic cards */}
      <div style={{ maxWidth: 1120, width: "100%", margin: "0 auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        <div className="hi-sk-card" style={{ height: 120, borderRadius: 24 }} />
        <div className="hi-sk-card" style={{ height: 120, borderRadius: 24 }} />
        <div className="hi-sk-card" style={{ height: 120, borderRadius: 24 }} />
      </div>
    </div>
  );
}
