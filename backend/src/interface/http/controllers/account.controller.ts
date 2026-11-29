import { z } from 'zod';
import { SESSION_COOKIE_NAME } from '../../../application/authorization/ports/session-port';
import type { AppServices } from '../composition-root';
import { assertSameOrigin } from '../guards/assert-same-origin';
import { readRequestId, readSessionCookie } from '../guards/require-session';
import { HttpError } from '../http-error';
import { jsonResponse } from '../responses/error-handler';
import { ok } from '../responses/response';
import { createSessionCookieBuilder } from '../responses/session-cookie';

const UpdateOwnProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Nama lengkap minimal 2 karakter.')
    .max(80, 'Nama lengkap maksimal 80 karakter.'),
  identifier: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9._-]{4,32}$/, 'ID (NIP/NISN) harus 4-32 karakter huruf, angka, titik, atau strip.'),
  email: z
    .string()
    .trim()
    .max(120, 'Email maksimal 120 karakter.')
    .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
      message: 'Format email tidak valid.',
    }),
  phone: z.string().trim().max(40, 'Nomor telepon maksimal 40 karakter.'),
  positionTitle: z.string().trim().max(80, 'Jabatan atau keterangan maksimal 80 karakter.'),
});

/**
 * Controller pengaturan profil akun milik pengguna yang sedang login.
 *
 * Seluruh operasi hanya mengakses actor.id dari sesi server yang terverifikasi;
 * pengguna tidak dapat membaca atau mengubah akun milik pengguna lain.
 */
export function createAccountController(services: AppServices) {
  const cookies = createSessionCookieBuilder(services.env);

  return {
    async getMe(request: Request): Promise<Response> {
      const profile = await services.manageRbac.getOwnProfile(readSessionCookie(request));
      return jsonResponse(ok({ profile }), 200);
    },

    async updateMe(request: Request): Promise<Response> {
      assertSameOrigin(request, services.env.appBaseUrl);

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        throw HttpError.badRequest('Badan permintaan harus berupa JSON.');
      }

      const parsed = UpdateOwnProfileSchema.safeParse(body);
      if (!parsed.success) {
        throw HttpError.badRequest(
          parsed.error.issues[0]?.message ?? 'Data profil akun tidak valid.',
          parsed.error.issues.map((issue) => issue.message),
        );
      }

      const updated = await services.manageRbac.updateOwnProfile({
        sessionToken: readSessionCookie(request),
        displayName: parsed.data.displayName,
        identifier: parsed.data.identifier,
        email: parsed.data.email,
        phone: parsed.data.phone,
        positionTitle: parsed.data.positionTitle,
        requestId: readRequestId(request),
      });

      const refreshed = services.sessionIssuer.issue({
        userId: updated.id,
        nip: updated.identifier,
        displayName: updated.displayName,
        roles: updated.roles,
        studentId: updated.studentId,
        ssoProvider: updated.ssoProvider,
        ttlSeconds: services.env.sessionTtlSeconds,
      });

      return jsonResponse(
        ok({ profile: updated }),
        200,
        {
          'set-cookie': cookies.issue(SESSION_COOKIE_NAME, refreshed.token, refreshed.expiresAt),
        },
      );
    },
  };
}
