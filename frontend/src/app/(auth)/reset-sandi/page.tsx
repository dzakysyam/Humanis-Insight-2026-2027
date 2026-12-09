import type { Metadata } from 'next';
import { FormResetSandi } from '@/components/auth/sandi-forms';

export const metadata: Metadata = { title: 'Buat kata sandi baru', robots: { index: false }, referrer: 'no-referrer' };

export default function HalamanResetSandi() {
  return <FormResetSandi />;
}
