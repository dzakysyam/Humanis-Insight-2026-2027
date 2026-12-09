import { createStrukturSekolahController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  return createStrukturSekolahController(getServices()).list();
}
