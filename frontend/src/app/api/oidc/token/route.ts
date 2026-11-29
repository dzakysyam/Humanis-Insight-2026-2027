import { createOidcController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  return createOidcController(getServices()).token(request);
}
