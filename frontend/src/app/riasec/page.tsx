import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Fredoka } from 'next/font/google';
import { RiasecStudentApp } from '@/components/riasec/riasec-student-app';
import { getCurrentUser } from '@/lib/server/session';

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-fredoka',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Asesmen Minat & Bakat RIASEC | SMK Tiara Nusa One',
  description: 'Asesmen minat dan bakat RIASEC Holland siswa SMK Tiara Nusa One.',
};

export const dynamic = 'force-dynamic';

export default async function RiasecPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/masuk?returnTo=/riasec');
  }
  const isStudent = user.roles.includes('SISWA');
  return (
    <div className={fredoka.variable}>
      <RiasecStudentApp
        lockedNis={isStudent ? (user.studentId ?? null) : null}
        defaultNama={isStudent ? user.displayName : ''}
      />
    </div>
  );
}
