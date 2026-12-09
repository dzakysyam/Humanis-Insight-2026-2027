import { PhotoError, readBodyLimited } from '../../../domain/identity/profile-photo';
import type { AppServices } from '../composition-root';
import { assertSameOrigin } from '../guards/assert-same-origin';
import { readSessionCookie } from '../guards/require-session';
import { toErrorResponse } from '../responses/error-handler';

const NO_STORE = { 'content-type': 'application/json', 'cache-control': 'no-store' };

function fail(error: unknown): Response {
  if (error instanceof PhotoError) {
    return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: NO_STORE });
  }
  return toErrorResponse(error);
}

/**
 * Foto profil akun Humanis (milik pengguna yang sedang masuk saja).
 * GET /api/v1/profil · GET|PUT|DELETE /api/v1/profil/foto
 */
export function createProfilePhotoController(services: AppServices) {
  return {
    async status(request: Request): Promise<Response> {
      try {
        return new Response(JSON.stringify(await services.profilePhotos.status(readSessionCookie(request))), { headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },
    async get(request: Request): Promise<Response> {
      try {
        const photo = await services.profilePhotos.get(readSessionCookie(request));
        if (!photo) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
        return new Response(Buffer.from(photo.bytes), {
          headers: {
            'content-type': photo.mime,
            'cache-control': 'private, max-age=0, must-revalidate',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'",
            'content-disposition': 'inline',
          },
        });
      } catch (error) {
        return fail(error);
      }
    },
    async put(request: Request): Promise<Response> {
      try {
        assertSameOrigin(request, services.env.appBaseUrl);
        const bytes = await readBodyLimited(request);
        return new Response(JSON.stringify(await services.profilePhotos.put(readSessionCookie(request), bytes, bytes.byteLength)), { headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },
    async remove(request: Request): Promise<Response> {
      try {
        assertSameOrigin(request, services.env.appBaseUrl);
        return new Response(JSON.stringify(await services.profilePhotos.remove(readSessionCookie(request))), { headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },
  };
}
