import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME } from '@humanis/backend/server';
import type { AuthenticatedUser, PublicAccount } from '@humanis/backend';
import { getServices } from './services';

/**
 * Resolusi pengguna di server.
 *
 * Fungsi ini hanya boleh dipanggil dari Server Component atau Route Handler.
 * Menyembunyikan tautan di menu tidak menggantikan pemeriksaan ini.
 */
export async function getSessionToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const token = await getSessionToken();
  return getServices().sessionProvider.resolve(token);
}

/**
 * Membaca profil lengkap akun milik pengguna yang sedang login.
 */
export async function getCurrentAccountProfile(): Promise<PublicAccount | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  try {
    return await getServices().manageRbac.getOwnProfile(token);
  } catch {
    return null;
  }
}
