import { assertSameOrigin } from '../guards/assert-same-origin';
import { readSessionCookie } from '../guards/require-session';
import { HttpError } from '../http-error';
import { jsonResponse, toErrorResponse } from '../responses/error-handler';
import { ok } from '../responses/response';
import type { AppServices } from '../composition-root';

/**
 * Controller inbox integrasi laporan bidang (SENTRA, Tracer Study, dan aplikasi bidang lain).
 * - POST /api/v1/integrations/reports -> terima snapshot laporan via RS256 `service+jwt`
 * - GET  /api/v1/integrations/reports -> daftar snapshot untuk Kepala Sekolah / Admin
 * - POST /api/v1/integrations/reports/decisions -> kirim keputusan Kepala Sekolah ke aplikasi sumber
 */
export function createIntegrationsController(services: AppServices) {
  return {
    async ingest(request: Request): Promise<Response> {
      try {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          throw HttpError.badRequest('Badan permintaan harus berupa JSON.');
        }

        const result = await services.fieldIntegrationInbox.ingestReport(
          body,
          request.headers.get('authorization'),
          request.headers.get('idempotency-key'),
        );

        return new Response(
          JSON.stringify({
            acceptedVersion: result.acceptedVersion,
            data: result.snapshot,
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
          },
        );
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async list(request: Request): Promise<Response> {
      try {
        const snapshots = await services.fieldIntegrationInbox.listSnapshots(
          readSessionCookie(request),
        );
        return jsonResponse(ok({ snapshots }), 200);
      } catch (error) {
        return toErrorResponse(error);
      }
    },

    async decide(request: Request): Promise<Response> {
      try {
        assertSameOrigin(request, services.env.appBaseUrl);
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          throw HttpError.badRequest('Badan permintaan harus berupa JSON.');
        }

        const result = await services.fieldIntegrationInbox.submitHeadmasterDecision(
          readSessionCookie(request),
          body,
        );
        return jsonResponse(ok(result), 200);
      } catch (error) {
        return toErrorResponse(error);
      }
    },
  };
}
