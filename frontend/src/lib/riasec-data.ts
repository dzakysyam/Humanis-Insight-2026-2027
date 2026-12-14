export type RiasecCode = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';

export type RiasecQuestion = {
  readonly id: number;
  readonly code: RiasecCode;
  readonly text: string;
};

export type BakatQuestion = {
  readonly id: number;
  readonly aspect: string;
  readonly text: string;
};

export const RIASEC_META: Record<
  RiasecCode,
  {
    readonly name: string;
    readonly short: string;
    readonly color: string;
    readonly description: string;
    readonly careers: readonly string[];
  }
> = {
  R: {
    name: 'Realistic (Praktis)',
    short: 'Realistic',
    color: '#0099ff',
    description: 'Menyukai pekerjaan praktik langsung, alat, mesin, jaringan, dan aktivitas lapangan.',
    careers: ['Teknisi Jaringan (TJKT)', 'Teknisi Komputer & Hardware', 'Mekanik / Otomasi', 'Engineer Lapangan'],
  },
  I: {
    name: 'Investigative (Analitis)',
    short: 'Investigative',
    color: '#6366f1',
    description: 'Gemar menganalisis masalah, bereksperimen, menemukan pola, dan mendalami teknologi/sains.',
    careers: ['Programmer / Software Developer', 'Analis Data & Keamanan Siber', 'Peneliti Sains', 'System Analyst'],
  },
  A: {
    name: 'Artistic (Kreatif)',
    short: 'Artistic',
    color: '#ff007f',
    description: 'Ekspresif, imajinatif, dan senang menciptakan karya visual, desain, konten, atau musik.',
    careers: ['Desainer Grafis / UI-UX', 'Content Creator & Video Editor', 'Fotografer / Animator', 'Penulis Kreatif'],
  },
  S: {
    name: 'Social (Sosial)',
    short: 'Social',
    color: '#10b981',
    description: 'Senang membantu orang lain, berdiskusi, mengajar, dan bekerja sama dalam tim.',
    careers: ['Pendidik / Instruktur', 'Konselor & HRD', 'Customer Relations', 'Pekerja Sosial & Layanan Publik'],
  },
  E: {
    name: 'Enterprising (Wirausaha)',
    short: 'Enterprising',
    color: '#f59e0b',
    description: 'Percaya diri memimpin, berani mengambil inisiatif, persuasif, dan tertarik dunia bisnis.',
    careers: ['Wirausahawan / Founder', 'Digital Marketing & Sales', 'Manajer Proyek', 'Business Development'],
  },
  C: {
    name: 'Conventional (Terstruktur)',
    short: 'Conventional',
    color: '#0ea5e9',
    description: 'Teliti, rapi, menyukai pengolahan data, jadwal teratur, administrasi, dan prosedur jelas.',
    careers: ['Administrasi Perkantoran (MPLB)', 'Staf Keuangan & Akuntansi', 'Operator Data & Arsip', 'Quality Assurance'],
  },
};

export const RIASEC_QUESTIONS: readonly RiasecQuestion[] = [
  // R - Realistic
  { id: 1, code: 'R', text: 'Saya senang membuat atau memperbaiki sesuatu dengan tangan.' },
  { id: 2, code: 'R', text: 'Saya tertarik menggunakan alat atau mesin.' },
  { id: 3, code: 'R', text: 'Saya senang melakukan kegiatan praktik daripada hanya membaca teori.' },
  { id: 4, code: 'R', text: 'Saya tertarik dengan pekerjaan yang dilakukan di luar ruangan.' },
  { id: 5, code: 'R', text: 'Saya senang membuat benda atau produk yang dapat digunakan.' },
  { id: 6, code: 'R', text: 'Saya tertarik mempelajari cara kerja kendaraan, mesin, atau peralatan.' },
  // I - Investigative
  { id: 7, code: 'I', text: 'Saya senang mencari tahu mengapa sesuatu bisa terjadi.' },
  { id: 8, code: 'I', text: 'Saya suka memecahkan soal atau masalah yang menantang.' },
  { id: 9, code: 'I', text: 'Saya tertarik melakukan eksperimen atau penelitian sederhana.' },
  { id: 10, code: 'I', text: 'Saya senang mengamati, membandingkan, dan menemukan pola.' },
  { id: 11, code: 'I', text: 'Saya tertarik mempelajari sains, teknologi, atau ilmu pengetahuan.' },
  { id: 12, code: 'I', text: 'Saya senang mencari informasi sebelum mengambil kesimpulan.' },
  // A - Artistic
  { id: 13, code: 'A', text: 'Saya senang menggambar, melukis, atau membuat karya visual.' },
  { id: 14, code: 'A', text: 'Saya tertarik membuat desain atau karya kreatif.' },
  { id: 15, code: 'A', text: 'Saya senang menulis cerita, puisi, atau membuat tulisan kreatif.' },
  { id: 16, code: 'A', text: 'Saya menikmati kegiatan musik, bernyanyi, atau memainkan alat musik.' },
  { id: 17, code: 'A', text: 'Saya senang menemukan cara yang berbeda dan unik dalam mengerjakan sesuatu.' },
  { id: 18, code: 'A', text: 'Saya tertarik pada fotografi, video, animasi, atau desain digital.' },
  // S - Social
  { id: 19, code: 'S', text: 'Saya senang membantu teman yang sedang mengalami kesulitan.' },
  { id: 20, code: 'S', text: 'Saya senang berdiskusi dan berbicara dengan orang lain.' },
  { id: 21, code: 'S', text: 'Saya tertarik mengajar atau menjelaskan sesuatu kepada orang lain.' },
  { id: 22, code: 'S', text: 'Saya senang bekerja dalam kelompok.' },
  { id: 23, code: 'S', text: 'Saya mudah memahami perasaan atau keadaan orang lain.' },
  { id: 24, code: 'S', text: 'Saya tertarik melakukan kegiatan yang bermanfaat bagi masyarakat.' },
  // E - Enterprising
  { id: 25, code: 'E', text: 'Saya senang menjadi pemimpin dalam kegiatan kelompok.' },
  { id: 26, code: 'E', text: 'Saya berani menyampaikan ide atau pendapat di depan orang lain.' },
  { id: 27, code: 'E', text: 'Saya tertarik membuat atau menjalankan usaha.' },
  { id: 28, code: 'E', text: 'Saya senang meyakinkan orang lain terhadap ide yang saya miliki.' },
  { id: 29, code: 'E', text: 'Saya senang mengambil inisiatif ketika melihat suatu masalah.' },
  { id: 30, code: 'E', text: 'Saya tertarik mempelajari pemasaran, bisnis, atau cara menjual produk.' },
  // C - Conventional
  { id: 31, code: 'C', text: 'Saya senang menyusun data atau informasi agar lebih rapi.' },
  { id: 32, code: 'C', text: 'Saya senang membuat daftar dan membuat jadwal kegiatan.' },
  { id: 33, code: 'C', text: 'Saya teliti ketika mengerjakan tugas yang membutuhkan ketepatan.' },
  { id: 34, code: 'C', text: 'Saya senang bekerja menggunakan komputer untuk mengolah data atau dokumen.' },
  { id: 35, code: 'C', text: 'Saya nyaman mengikuti aturan dan langkah kerja yang jelas.' },
  { id: 36, code: 'C', text: 'Saya senang mengarsipkan, mencatat atau mengelompokkan informasi.' },
];

export const BAKAT_QUESTIONS: readonly BakatQuestion[] = [
  { id: 1, aspect: 'Linguistik (Bahasa)', text: 'Saya mudah mengungkapkan ide melalui tulisan atau lisan.' },
  { id: 2, aspect: 'Logika Matematika', text: 'Saya suka berhitung dan memecahkan masalah logika.' },
  { id: 3, aspect: 'Visual Spasial', text: 'Saya mudah memahami gambar dan desain.' },
  { id: 4, aspect: 'Kinestetik', text: 'Saya aktif bergerak dan belajar melalui praktik.' },
  { id: 5, aspect: 'Musik', text: 'Saya peka terhadap nada dan irama.' },
  { id: 6, aspect: 'Interpersonal', text: 'Saya mudah memahami perasaan orang lain.' },
  { id: 7, aspect: 'Intrapersonal', text: 'Saya mengenal diri saya dengan baik.' },
  { id: 8, aspect: 'Naturalis', text: 'Saya menyukai tumbuhan, hewan, dan alam.' },
];

export type RiasecScores = Record<RiasecCode, number>;

export type RiasecResult = {
  readonly scores: RiasecScores;
  readonly hollandCode: string;
  readonly dominant: RiasecCode;
  readonly topTalents: readonly string[];
};

export function hitungHasilRiasec(
  riasecAnswers: Record<number, number>,
  bakatAnswers: Record<number, number>,
): RiasecResult {
  const scores: RiasecScores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const q of RIASEC_QUESTIONS) {
    const val = Number(riasecAnswers[q.id] ?? 0);
    if (val >= 1 && val <= 5) {
      scores[q.code] += val;
    }
  }
  const ranked: RiasecCode[] = (['R', 'I', 'A', 'S', 'E', 'C'] as RiasecCode[]).sort(
    (a, b) => scores[b] - scores[a],
  );
  const topTalents = [...BAKAT_QUESTIONS]
    .sort((a, b) => Number(bakatAnswers[b.id] ?? 0) - Number(bakatAnswers[a.id] ?? 0))
    .slice(0, 3)
    .map((b) => b.aspect);

  return {
    scores,
    hollandCode: ranked.slice(0, 3).join(''),
    dominant: ranked[0]!,
    topTalents,
  };
}
