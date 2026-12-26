import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { SecurityGuard } from '@/components/security-guard';
import { NavProgress } from '@/components/ui/nav-progress';
import { ThemeProvider } from '@/components/theme-toggle';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plus-jakarta-sans',
});

export const metadata: Metadata = {
  title: {
    default: 'Humanis Insight - SMK Tiara Nusa',
    template: '%s - Humanis Insight',
  },
  description:
    'Platform manajemen sekolah internal SMK Tiara Nusa. Dashboard Kepala Sekolah sebagai pusat monitoring modul.',
  robots: {
    // Aplikasi internal tidak boleh diindeks mesin pencari.
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={plusJakartaSans.variable}>
      <head>
        <link rel="preconnect" href="https://sentra-tu-smktn.vercel.app" />
        <link rel="preconnect" href="https://tracer-study-smktn.vercel.app" />
        <link rel="preconnect" href="https://epoint-smktn.vercel.app" />
        <link rel="preconnect" href="https://presta-smktn.vercel.app" />
        <link rel="preconnect" href="https://riasec-smktn.vercel.app" />
      </head>
      <body className="min-h-screen bg-cream text-ink antialiased">
        <SecurityGuard />
        <ThemeProvider>
        <NavProgress />
        {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
