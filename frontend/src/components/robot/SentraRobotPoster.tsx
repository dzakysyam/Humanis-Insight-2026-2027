"use client";

import { useId } from "react";
import type { RobotExpression, RobotStamp } from "./robot-types";

// Lengan: bahu kiri (74,168) dan kanan (166,168) dengan pose per ekspresi.
const ARM_LEFT: Partial<Record<RobotExpression, string>> = {
  idle: "M74 170 Q62 190 66 210",
  wave: "M74 170 Q62 190 66 210",
  point: "M74 170 Q62 190 66 210",
  think: "M74 170 Q62 190 66 210",
  celebrate: "M74 168 Q52 150 50 124",
  shrug: "M74 170 Q54 176 48 160",
};
const ARM_RIGHT: Partial<Record<RobotExpression, string>> = {
  idle: "M166 170 Q178 190 174 210",
  wave: "M166 168 Q192 150 196 120",
  point: "M166 170 Q190 168 210 156",
  think: "M166 170 Q186 162 170 140",
  celebrate: "M166 168 Q188 150 190 124",
  shrug: "M166 170 Q186 176 192 160",
};
const HAND_LEFT = (e: RobotExpression): [number, number][] =>
  e === "celebrate" ? [[50, 118]] : e === "shrug" ? [[46, 154]] : [[66, 214]];
const HAND_RIGHT = (e: RobotExpression): [number, number][] =>
  e === "wave" ? [[196, 114]] : e === "point" ? [[214, 154]] : e === "think" ? [[168, 136]] : e === "celebrate" ? [[190, 118]] : e === "shrug" ? [[194, 154]] : [[174, 214]];

function Face({ expression }: { expression: RobotExpression }) {
  if (expression === "celebrate") {
    return (
      <g strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M98 98 Q106 86 114 98" />
        <path d="M126 96 Q134 84 142 96" />
      </g>
    );
  }
  if (expression === "shrug") {
    return (
      <g strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M98 94 L114 100 L98 106" />
        <path d="M142 92 L126 98 L142 104" />
      </g>
    );
  }
  if (expression === "think") {
    return (
      <>
        <ellipse cx="106" cy="96" rx="7" ry="9" stroke="none" />
        <path d="M126 94 L142 92" strokeWidth="6" strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      <ellipse cx="106" cy="96" rx="7" ry="9" stroke="none" />
      <ellipse cx="134" cy="94" rx="7" ry="9" stroke="none" />
    </>
  );
}

type PosterProps = {
  expression?: RobotExpression;
  stamp?: RobotStamp;
  size?: "sm" | "md" | "lg";
  headOffset?: { x: number; y: number };
  staticOnly?: boolean;
};

const SIZE_MAP = {
  sm: { width: 88, height: 96 },
  md: { width: 164, height: 178 },
  lg: { width: 236, height: 256 },
} as const;

export function SentraRobotPoster({
  expression = "idle",
  stamp = null,
  size = "md",
  headOffset = { x: 0, y: 0 },
  staticOnly = false,
}: PosterProps) {
  const dims = SIZE_MAP[size];
  const hx = staticOnly ? 0 : Math.max(-7, Math.min(7, headOffset.x));
  const hy = staticOnly ? 0 : Math.max(-5, Math.min(5, headOffset.y));
  const headTransform = hx || hy ? `translate(${hx.toFixed(1)}, ${hy.toFixed(1)})` : undefined;
  const uid = `rp-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div className={`sentra-robot-poster is-${size} is-expr-${expression}`} aria-hidden="true">
      <svg
        viewBox="0 0 240 260"
        width={dims.width}
        height={dims.height}
        fill="none"
        className="sentra-robot-svg"
      >
        <defs>
          <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff3d8b" />
            <stop offset="0.35" stopColor="#ff5a5f" />
            <stop offset="0.65" stopColor="#ff8a3d" />
            <stop offset="1" stopColor="#ffb347" />
          </linearGradient>
          <linearGradient id={`${uid}-shell`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#fbfaf7" />
            <stop offset="1" stopColor="#e2ddd5" />
          </linearGradient>
          <filter id={`${uid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id={`${uid}-badge`}>
            <circle cx="120" cy="196" r="13" />
          </clipPath>
        </defs>

        <ellipse cx="120" cy="246" rx="52" ry="8" fill="#141414" fillOpacity="0.12" />

        {/* Kaki */}
        {[100, 140].map(x => (
          <g key={x}>
            <rect x={x - 11} y="218" width="22" height="18" rx="6" fill={`url(#${uid}-shell)`} />
            <rect x={x - 13} y="234" width="26" height="9" rx="4" fill="#f8f6f2" stroke="#d9d3ca" />
          </g>
        ))}

        {/* Lengan */}
        <g stroke={`url(#${uid}-shell)`} strokeWidth="15" strokeLinecap="round">
          <path d={ARM_LEFT[expression] ?? ARM_LEFT.idle} />
          <path d={ARM_RIGHT[expression] ?? ARM_RIGHT.idle} />
        </g>
        {[...HAND_LEFT(expression), ...HAND_RIGHT(expression)].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="9" fill="#f8f6f2" stroke="#d9d3ca" />
          </g>
        ))}
        <circle cx="74" cy="168" r="8" fill="#1b1b1f" />
        <circle cx="166" cy="168" r="8" fill="#1b1b1f" />

        {/* Badan dengan lencana logo sekolah */}
        <rect x="76" y="156" width="88" height="66" rx="20" fill={`url(#${uid}-shell)`} />
        <rect x="84" y="156" width="72" height="9" rx="4.5" fill="#f8f6f2" />
        {["#ff8a3d", "#ff5a5f", "#ff3d8b"].map((c, i) => (
          <circle key={c} cx={112 + i * 8} cy="174" r="2.6" fill={c} />
        ))}
        <circle cx="120" cy="196" r="15" fill={`url(#${uid}-ring)`} />
        <circle cx="120" cy="196" r="13" fill="#fff" />
        <image href="/branding/logo-tiara-nusa.webp" x="107" y="183" width="26" height="26" clipPath={`url(#${uid}-badge)`} />
        <rect x="88" y="186" width="4" height="22" rx="2" fill="#1b1b1f" />
        <rect x="148" y="186" width="4" height="22" rx="2" fill="#1b1b1f" />
        <rect x="112" y="146" width="16" height="12" rx="3" fill="#1b1b1f" />

        {/* Kepala */}
        <g className="robot-head-group" transform={headTransform}>
          <g transform="rotate(-6 120 92)">
            <rect x="50" y="32" width="140" height="122" rx="24" fill={`url(#${uid}-shell)`} />
            <circle cx="46" cy="94" r="12" fill="#1b1b1f" />
            <circle cx="194" cy="94" r="12" fill="#1b1b1f" />
            <circle cx="40" cy="94" r="7" fill="#f8f6f2" />
            <circle cx="200" cy="94" r="7" fill="#f8f6f2" />
            <rect x="58" y="40" width="124" height="106" rx="28" fill={`url(#${uid}-ring)`} />
            <rect x="70" y="51" width="100" height="84" rx="19" fill="#f8f6f2" />
            <rect x="76" y="57" width="88" height="72" rx="15" fill="#0b0b0d" />
            <g fill="#fff" stroke="#fff" filter={`url(#${uid}-glow)`}>
              <Face expression={expression} />
            </g>
          </g>
        </g>
      </svg>

      {stamp ? <span className="sentra-robot-stamp">{stamp}</span> : null}
    </div>
  );
}
