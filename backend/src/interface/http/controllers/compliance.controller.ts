import { assertSameOrigin } from '../guards/assert-same-origin';
import { readSessionCookie } from '../guards/require-session';
import { HttpError } from '../http-error';
import { jsonResponse, toErrorResponse } from '../responses/error-handler';
import { ok } from '../responses/response';
import type { AppServices } from '../composition-root';

/**
 * Kepatuhan laporan lintas bidang.
 * - GET /api/v1/compliance/overview          -> Kepala Sekolah / Admin (sesi Humanis)
 * - PUT /api/v1/compliance/reminders         -> Kepala Sekolah memilih bidang penerima pengingat
 * - GET /api/v1/integrations/compliance      -> website bidang (service+jwt, scope compliance:read)
 */
export function createComplianceController(services: AppServices) {
  return {
    async overview(request: Request): Promise<Response> {
      try {
        return jsonResponse(ok(await services.fieldCompliance.overview(readSessionCookie(request))), 200);
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async setReminder(request: Request): Promise<Response> {
      try {
        assertSameOrigin(request, services.env.appBaseUrl);
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          throw HttpError.badRequest('Badan permintaan harus berupa JSON.');
        }
        return jsonResponse(ok(await services.fieldCompliance.setReminder(readSessionCookie(request), body)), 200);
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async forService(request: Request): Promise<Response> {
      try {
        const data = await services.fieldCompliance.forService(request.headers.get('authorization'));
        return new Response(JSON.stringify({ data }), {
          status: 200,
          headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
        });
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  };
}
