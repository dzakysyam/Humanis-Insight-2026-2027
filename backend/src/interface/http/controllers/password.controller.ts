import { z } from 'zod';
import type { AppServices } from '../composition-root';
import { assertSameOrigin } from '../guards/assert-same-origin';
import { readSessionCookie } from '../guards/require-session';
import { HttpError } from '../http-error';
import { jsonResponse } from '../responses/error-handler';
import { ok } from '../responses/response';

async function bacaBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw HttpError.badRequest('Badan permintaan harus berupa JSON.');
  }
  const r = schema.safeParse(body);
  if (!r.success) throw HttpError.badRequest(r.error.issues[0]?.message ?? 'Data tidak valid.');
  return r.data;
}

const Ganti = z.object({ current: z.string().min(1, 'Isi kata sandi saat ini.').max(128), next: z.string().min(1, 'Isi kata sandi baru.').max(128) });
const Lupa = z.object({ identifier: z.string().trim().min(1, 'Isi NIP, NISN, NIS, atau nama pengguna.').max(64) });
const Reset = z.object({ token: z.string().max(80), next: z.string().min(1, 'Isi kata sandi baru.').max(128) });

/**
 * POST /api/v1/account/password       ubah sandi (sesi)
 * GET  /api/v1/account/password       status wajib ganti (sesi)
 * POST /api/v1/auth/lupa-sandi        minta tautan reset (publik, dibatasi laju)
 * POST /api/v1/auth/reset-sandi       pakai tautan reset (publik)
 * POST /api/v1/admin/accounts/:id/password  reset oleh admin -> sandi sementara wajib ganti
 */
export function createPasswordController(services: AppServices) {
  return {
    async status(request: Request): Promise<Response> {
      return jsonResponse(ok(await services.managePassword.status(readSessionCookie(request))), 200);
    },
    async change(request: Request): Promise<Response> {
      assertSameOrigin(request, services.env.appBaseUrl);
      const b = await bacaBody(request, Ganti);
      await services.managePassword.changePassword(readSessionCookie(request), b);
      return jsonResponse(ok({ changed: true }), 200);
    },
    async forgot(request: Request): Promise<Response> {
      assertSameOrigin(request, services.env.appBaseUrl);
      const b = await bacaBody(request, Lupa);
      const limit = await services.distributedRateLimiter.consume(request, `reset:${b.identifier}`);
      if (!limit.allowed) {
        return jsonResponse(
          { error: { code: 'RATE_LIMITED', message: `Terlalu banyak permintaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.` } },
          429,
          { 'retry-after': String(limit.retryAfterSeconds) },
        );
      }
      return jsonResponse(ok(await services.managePassword.requestReset(b.identifier)), 200);
    },
    async reset(request: Request): Promise<Response> {
      assertSameOrigin(request, services.env.appBaseUrl);
      const b = await bacaBody(request, Reset);
      const limit = await services.distributedRateLimiter.consume(request, 'reset-token');
      if (!limit.allowed) {
        return jsonResponse({ error: { code: 'RATE_LIMITED', message: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.` } }, 429, { 'retry-after': String(limit.retryAfterSeconds) });
      }
      await services.managePassword.resetWithToken(b.token, b.next);
      return jsonResponse(ok({ reset: true }), 200);
    },
    async adminReset(request: Request, userId: string): Promise<Response> {
      assertSameOrigin(request, services.env.appBaseUrl);
      const r = await services.managePassword.adminReset(readSessionCookie(request), userId);
      return jsonResponse(ok(r), 200, { 'cache-control': 'no-store' });
    },
  };
}
