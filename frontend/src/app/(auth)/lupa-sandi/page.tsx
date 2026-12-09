import type { Metadata } from 'next';
import { FormLupaSandi } from '@/components/auth/sandi-forms';

export const metadata: Metadata = { title: 'Lupa kata sandi', robots: { index: false } };

export default function HalamanLupaSandi() {
  return <FormLupaSandi />;
}
