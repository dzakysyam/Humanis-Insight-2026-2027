import type { NextConfig } from 'next';

/**
 * Header keamanan untuk semua halaman dan API. CSP belum dipasang karena Next memakai skrip inline;
 * pasang CSP bernonce di reverse proxy atau middleware setelah diuji di server.
 */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  compress: true,
  experimental: { optimizePackageImports: ['lucide-react', 'three'] },
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  /**
   * Backend adalah paket internal, bukan server HTTP terpisah.
   * Paket ini masuk ke bundel server dan harus ikut dikompilasi oleh Next.
   */
  transpilePackages: ['@humanis/backend'],
  poweredByHeader: false,
};

export default nextConfig;
