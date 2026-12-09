import { createPasswordController, withErrorHandling } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export const POST = withErrorHandling((request: Request) => createPasswordController(getServices()).forgot(request));
