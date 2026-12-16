import { PhotoError, readBodyLimited } from '../../../domain/identity/profile-photo';
import type { AppServices } from '../composition-root';
import { toErrorResponse } from '../responses/error-handler';

const NO_STORE = { 'content-type': 'application/json', 'cache-control': 'no-store' };

function fail(error: unknown): Response {
  if (error instanceof PhotoError) {
    return new Response(JSON.stringify({ error: error.message }), { status: error.status, headers: NO_STORE });
  }
  return toErrorResponse(error);
}

/**
 * Struktur pimpinan, pendidik, dan staf SMK Tiara Nusa (publik tanpa data sensitif & tanpa siswa)
 * serta endpoint sinkronisasi foto profil lintas website bidang (RS256 service+jwt scope profile:sync).
 */
export function createStrukturSekolahController(services: AppServices) {
  return {
    async list(): Promise<Response> {
      try {
        const data = await services.strukturSekolah.listStructure();
        return new Response(JSON.stringify({ data }), { status: 200, headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },

    async photo(userId: string): Promise<Response> {
      try {
        const photo = await services.strukturSekolah.getMemberPhoto(userId);
        if (!photo) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
        return new Response(Buffer.from(photo.bytes), {
          headers: {
            'content-type': photo.mime,
            'cache-control': 'public, max-age=0, must-revalidate',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'",
            'content-disposition': 'inline',
          },
        });
      } catch (error) {
        return fail(error);
      }
    },

    async syncGet(request: Request): Promise<Response> {
      try {
        const url = new URL(request.url);
        const auth = request.headers.get('authorization');
        const subject = request.headers.get('x-profile-subject');
        const username = request.headers.get('x-profile-username');
        if (url.searchParams.get('meta') === '1') {
          const data = await services.strukturSekolah.getFieldPhotoMeta(auth, subject, username);
          return new Response(JSON.stringify({ data }), { status: 200, headers: NO_STORE });
        }
        const photo = await services.strukturSekolah.getFieldPhoto(auth, subject, username);
        if (!photo) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
        return new Response(Buffer.from(photo.bytes), {
          status: 200,
          headers: {
            'content-type': photo.mime,
            'x-photo-version': String(photo.updatedAt.getTime()),
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
            'content-security-policy': "default-src 'none'",
            'content-disposition': 'inline',
          },
        });
      } catch (error) {
        return fail(error);
      }
    },

    async syncPut(request: Request): Promise<Response> {
      try {
        const bytes = await readBodyLimited(request);
        const result = await services.strukturSekolah.syncFieldPhoto(
          request.headers.get('authorization'),
          request.headers.get('x-profile-subject'),
          request.headers.get('x-profile-username'),
          bytes,
          bytes.byteLength,
        );
        return new Response(JSON.stringify({ data: result }), { status: 200, headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },

    async syncRemove(request: Request): Promise<Response> {
      try {
        const result = await services.strukturSekolah.removeFieldPhoto(
          request.headers.get('authorization'),
          request.headers.get('x-profile-subject'),
          request.headers.get('x-profile-username'),
        );
        return new Response(JSON.stringify({ data: result }), { status: 200, headers: NO_STORE });
      } catch (error) {
        return fail(error);
      }
    },
  };
}
