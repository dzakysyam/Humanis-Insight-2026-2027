import { createProfilePhotoController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).status(request);
}
