import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Halaman tidak ditemukan',
};

export default function NotFound() {
  return (
    <main className="hi-404" aria-labelledby="hi-404-title">
      <span className="hi-404-code" aria-hidden="true">
        404
      </span>
      <div className="hi-404-content">
        <span className="hi-404-visual neu-raised">
          <Image
            src="/logo-tiara-nusa.webp"
            alt="Logo SMK Tiara Nusa"
            width={96}
            height={96}
            priority
          />
        </span>
        <p className="hi-404-brand">
          Humanis <span>Insight</span>
        </p>
        <h1 id="hi-404-title">Halaman tidak ditemukan</h1>
        <p className="hi-404-lead">
          Alamat ini tidak tersedia di Humanis Insight. Periksa kembali tautannya atau kembali ke beranda
        </p>
        <Link href="/" className="hi-404-cta">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Kembali ke beranda</span>
        </Link>
        <p className="hi-404-alt">
          Sudah masuk? <Link href="/dashboard">Buka dashboard</Link>
        </p>
      </div>
    </main>
  );
}
