import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

const LOCAL_DEV_SSO_SECRET = 'dev-local-tracer-sso-handoff-secret-2026';

function getSharedSsoSecret(): string {
  const fromEnv = process.env.TRACER_SSO_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 32) {
    return fromEnv;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('TRACER_SSO_SECRET wajib diisi minimal 32 karakter pada produksi.');
  }
  return LOCAL_DEV_SSO_SECRET;
}

function mapRoleForTracer(roles: readonly string[]): 'KEPALA_SEKOLAH' | 'BK' | 'SISWA' | null {
  if (roles.includes('KEPALA_SEKOLAH')) return 'KEPALA_SEKOLAH';
  if (roles.includes('BK') || roles.includes('ADMIN')) return 'BK';
  if (roles.includes('SISWA')) return 'SISWA';
  return null;
}

/**
 * GET /api/v1/sso/tracer-study
 *
 * Titik otorisasi SSO dari Humanis Insight menuju aplikasi Tracer Study.
 * - Jika belum login, arahkan ke /masuk?next=/api/v1/sso/tracer-study.
 * - Jika sudah login, terbitkan token handoff HMAC-SHA256 berumur 60 detik
 *   dan redirect ke callback Tracer Study.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const origin = new URL(request.url).origin;

  if (!user) {
    return NextResponse.redirect(new URL('/masuk?next=/api/v1/sso/tracer-study', origin));
  }

  const mappedRole = mapRoleForTracer(user.roles);
  if (!mappedRole) {
    return NextResponse.redirect(new URL('/dashboard', origin));
  }

  const tracerBaseUrl = (process.env.TRACER_STUDY_PUBLIC_URL?.trim() || 'http://localhost:3200').replace(
    /\/+$/,
    '',
  );

  const payload = {
    sub: user.id,
    name: user.displayName,
    role: mappedRole,
    studentId: user.studentId ?? null,
    exp: Math.floor(Date.now() / 1000) + 60,
  };

  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', getSharedSsoSecret()).update(body).digest('base64url');
  const token = `${body}.${sig}`;

  return NextResponse.redirect(`${tracerBaseUrl}/api/v1/auth/sso-callback?token=${encodeURIComponent(token)}`);
}
