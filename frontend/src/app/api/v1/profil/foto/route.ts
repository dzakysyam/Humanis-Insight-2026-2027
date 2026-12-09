import { createProfilePhotoController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).get(request);
}

export async function PUT(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).put(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).remove(request);
}
