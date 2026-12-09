import { createComplianceController } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request): Promise<Response> {
  return createComplianceController(getServices()).setReminder(request);
}
