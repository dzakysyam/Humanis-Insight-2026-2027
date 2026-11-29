import { createAccountController, withErrorHandling } from '@humanis/backend/server';
import { getServices } from '@/lib/server/services';

export const dynamic = 'force-dynamic';

export const GET = withErrorHandling((request: Request) =>
  createAccountController(getServices()).getMe(request),
);

export const PATCH = withErrorHandling((request: Request) =>
  createAccountController(getServices()).updateMe(request),
);
