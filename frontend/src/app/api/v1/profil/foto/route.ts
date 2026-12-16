import { createProfilePhotoController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const res = await createProfilePhotoController(getServices()).get(request);
  const url = new URL(request.url);
  // Permintaan berversi (?v=...) aman di-cache penuh di browser agar avatar tidak diunduh ulang tiap pindah halaman.
  if (res.ok && url.searchParams.get('v')) {
    const headers = new Headers(res.headers);
    headers.set('cache-control', 'private, max-age=31536000, immutable');
    return new Response(res.body, { status: res.status, headers });
  }
  return res;
}

export async function PUT(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).put(request);
}

export async function DELETE(request: Request): Promise<Response> {
  return createProfilePhotoController(getServices()).remove(request);
}
