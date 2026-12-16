import { createStrukturSekolahController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return createStrukturSekolahController(getServices()).syncGet(request);
}

export async function PUT(request: Request): Promise<Response> {
  return createStrukturSekolahController(getServices()).syncPut(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return createStrukturSekolahController(getServices()).syncRemove(request);
}
