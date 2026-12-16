/**
 * Mengembalikan base URL layanan Tracer Study untuk panggilan server-to-server dan redirect OIDC.
 * Memprioritaskan TRACER_STUDY_API_URL / TRACER_APP_URL / TRACER_STUDY_PUBLIC_URL.
 * Di produksi tidak pernah jatuh kembali ke http://localhost:3200.
 */
export function getTracerStudyBaseUrl(): string {
  const fromEnv =
    process.env.TRACER_STUDY_API_URL?.trim() ||
    process.env.TRACER_APP_URL?.trim() ||
    process.env.TRACER_STUDY_PUBLIC_URL?.trim();

  if (fromEnv) {
    return fromEnv.replace(/\/+$/, '');
  }

  if (process.env.NODE_ENV === 'production') {
    return 'https://tracer-study-smktn.vercel.app';
  }

  return 'http://localhost:3200';
}
