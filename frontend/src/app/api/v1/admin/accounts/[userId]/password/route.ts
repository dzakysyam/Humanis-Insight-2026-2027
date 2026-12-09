import { createPasswordController, withErrorHandling } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

/** POST /api/v1/admin/accounts/[userId]/password -> reset oleh Admin, sandi sementara wajib diganti saat masuk. */
export async function POST(request: Request, context: { params: Promise<{ userId: string }> }): Promise<Response> {
  const { userId } = await context.params;
  const controller = createPasswordController(getServices());
  return withErrorHandling((req: Request) => controller.adminReset(req, userId))(request);
}
