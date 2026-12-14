export type RobotExpression = "idle" | "wave" | "point" | "shrug" | "celebrate" | "think";

export type RobotStamp = "Diterima" | "Lunas" | "Tepat waktu" | null;

export const ROBOT_GREETINGS: Record<RobotExpression, string> = {
  idle: "Halo, saya pemandu berkas SENTRA",
  wave: "Selamat datang di ruang kerja Tata Usaha",
  point: "Semua rincian berkas tersusun rapi di sini",
  shrug: "Data belum ditemukan, coba periksa kata kunci atau filter",
  celebrate: "Berkas beres dan kwitansi langsung tercatat",
  think: "Rekap bulanan, semester, dan tahunan siap diunduh",
};

const EXPRESSION_CLIP_KEYWORDS: Record<RobotExpression, string[]> = {
  idle: ["idle", "stand", "breath", "rest"],
  wave: ["wave", "hello", "greet", "hi", "salute"],
  point: ["point", "show", "look", "direct"],
  shrug: ["shrug", "confuse", "empty", "sad"],
  celebrate: ["celebrate", "happy", "jump", "win", "yes", "cheer"],
  think: ["think", "ponder", "check", "read"],
};

/**
 * Memetakan ekspresi SENTRA hanya ke klip animasi yang benar-benar ada di file GLB.
 * Tidak pernah mengarang nama klip yang tidak tersedia.
 */
export function matchAvailableClipName(
  availableClipNames: string[],
  expression: RobotExpression,
): string | null {
  if (!availableClipNames.length) return null;
  const normalized = availableClipNames.map(name => ({ raw: name, lower: name.toLowerCase() }));
  const keywords = EXPRESSION_CLIP_KEYWORDS[expression];
  for (const kw of keywords) {
    const hit = normalized.find(item => item.lower.includes(kw));
    if (hit) return hit.raw;
  }
  const idleFallback = normalized.find(item => item.lower.includes("idle"));
  return idleFallback ? idleFallback.raw : (normalized[0]?.raw ?? null);
}
