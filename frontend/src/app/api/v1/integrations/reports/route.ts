import { createIntegrationsController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  return createIntegrationsController(getServices()).list(request);
}

export async function POST(request: Request): Promise<Response> {
  return createIntegrationsController(getServices()).ingest(request);
}
