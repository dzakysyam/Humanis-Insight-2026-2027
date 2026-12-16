import { cache } from 'react';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME } from '@humanis/backend/server';
import type { AuthenticatedUser, PublicAccount } from '@humanis/backend';
import { getServices } from './services';

/**
 * Resolusi pengguna di server (dideduplikasi per-request dengan React cache
 * agar layout dan halaman anak tidak mengulang query DB yang sama).
 */
export const getSessionToken = cache(async (): Promise<string | undefined> => {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
});

export const getCurrentUser = cache(async (): Promise<AuthenticatedUser | null> => {
  const token = await getSessionToken();
  if (!token) return null;
  return getServices().sessionProvider.resolve(token);
});

export const getMustChangePassword = cache(async (userId: string): Promise<boolean> => {
  return getServices().managePassword.mustChangeFor(userId);
});

/**
 * Membaca profil lengkap akun milik pengguna yang sedang login.
 */
export const getCurrentAccountProfile = cache(async (): Promise<PublicAccount | null> => {
  const token = await getSessionToken();
  if (!token) {
    return null;
  }
  try {
    return await getServices().manageRbac.getOwnProfile(token);
  } catch {
    return null;
  }
});
