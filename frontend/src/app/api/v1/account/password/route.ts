import { createPasswordController, withErrorHandling } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export const GET = withErrorHandling((request: Request) => createPasswordController(getServices()).status(request));
export const POST = withErrorHandling((request: Request) => createPasswordController(getServices()).change(request));
