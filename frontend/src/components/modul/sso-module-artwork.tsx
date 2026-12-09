import Image from 'next/image';
import type { ModuleKey } from '@humanis/backend';

const MODULE_ARTWORK_MAP: Record<
  Exclude<ModuleKey, 'HUMANIS'>,
  { readonly src: string; readonly alt: string }
> = {
  TATA_USAHA: { src: '/images/sso/tata-usaha.webp', alt: 'Ikon Tata Usaha' },
  ERAPORT: { src: '/images/sso/eraport.webp', alt: 'Ikon E-raport' },
  RIASEC: { src: '/images/sso/riasec.webp', alt: 'Ikon Riasec' },
  EPOINT: { src: '/images/sso/epoint.webp', alt: 'Ikon E-point' },
  ALUMNI: { src: '/images/sso/alumni.webp', alt: 'Ikon Alumni' },
  PRESTA: { src: '/images/sso/presta.webp', alt: 'Ikon Presta' },
};

/**
 * Ilustrasi ikon untuk setiap portal website sekolah di halaman SSO.
 */
export function SsoModuleArtwork({ moduleKey }: { moduleKey: Exclude<ModuleKey, 'HUMANIS'> }) {
  const artwork = MODULE_ARTWORK_MAP[moduleKey];

  return (
    <Image
      src={artwork.src}
      alt={artwork.alt}
      width={256}
      height={256}
      className="h-full w-full object-cover"
    />
  );
}
