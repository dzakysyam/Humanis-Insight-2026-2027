import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/session';
import { getTracerStudyBaseUrl } from '@/lib/server/tracer-url';

export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/sso/tracer-study
 *
 * Titik masuk terpusat menuju Tracer Study melalui alur resmi OIDC PKCE
 * (bukan token HMAC lokal).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const origin = new URL(request.url).origin;

  if (!user) {
    return NextResponse.redirect(new URL('/masuk?next=/api/v1/sso/tracer-study', origin));
  }

  const tracerBaseUrl = getTracerStudyBaseUrl();
  const returnTo = user.roles.includes('BK') || user.roles.includes('ADMIN_IT') ? '/verifikasi' : '/';
  return NextResponse.redirect(
    `${tracerBaseUrl}/api/v1/auth/login?returnTo=${encodeURIComponent(returnTo)}`,
  );
}
