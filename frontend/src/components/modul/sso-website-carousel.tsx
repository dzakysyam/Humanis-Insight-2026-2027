'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CircularCarousel, type CircularCarouselItem } from '@/components/ui/circular-carousel';

export type SsoWebsiteCard = {
  readonly key: string;
  readonly title: string;
  readonly subtitle: string;
  readonly statusLabel: string;
  readonly targetUrl: string | null;
  readonly isExternal: boolean;
  readonly imageSrc: string;
  readonly imageAlt: string;
};

export function SsoWebsiteCarousel({ items }: { readonly items: readonly SsoWebsiteCard[] }) {
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
        Belum ada portal website eksternal yang ditugaskan kepada role Anda.
      </div>
    );
  }

  const current = items[activeIndex] ?? items[0]!;
  const carouselItems: CircularCarouselItem[] = items.map((item) => ({
    src: item.imageSrc,
    alt: item.imageAlt,
    title: item.title,
    subtitle: item.subtitle,
  }));

  function openWebsite(card: SsoWebsiteCard) {
    if (card.targetUrl) {
      if (card.isExternal) {
        window.open(card.targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        router.push(card.targetUrl);
      }
      return;
    }
    router.push(`/modul/${card.key.toLowerCase()}`);
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative h-[420px] w-full sm:h-[480px]">
        <CircularCarousel
          items={carouselItems}
          preset="cylinder"
          intro="rise"
          cardWidth={210}
          aspectRatio={1}
          gap={28}
          speed={11}
          fadeColor="#fffdf8"
          depthFade={0.45}
          innerShade={0.45}
          cornerRadius={16}
          captions
          onChange={setActiveIndex}
          onItemClick={(_item, idx) => {
            const clicked = items[idx];
            if (!clicked) return;
            if (idx === activeIndex) {
              openWebsite(clicked);
            } else {
              setActiveIndex(idx);
            }
          }}
        />
      </div>

      {/* Bilah aksi website terpilih + tombol loncat cepat */}
      <div className="flex flex-col gap-4 border-t border-line bg-cream/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-navy">{current.title}</h3>
            <span
              className={
                /aktif.*sso|sso.*aktif/i.test(current.statusLabel)
                  ? 'sso-live-badge'
                  : 'rounded-full border border-navy/15 bg-blue/35 px-2.5 py-0.5 text-[11px] font-semibold text-navy'
              }
            >
              {/aktif.*sso|sso.*aktif/i.test(current.statusLabel) ? (
                <span className="sso-live-dot" aria-hidden="true" />
              ) : null}
              <span>{current.statusLabel}</span>
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted">{current.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {current.targetUrl ? (
            current.isExternal ? (
              <a
                href={current.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-5 py-2.5 text-xs font-bold text-cream transition hover:bg-navy/90"
              >
                <span>Masuk ke {current.title}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <Link
                href={current.targetUrl}
                className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-5 py-2.5 text-xs font-bold text-cream transition hover:bg-navy/90"
              >
                <span>Masuk ke {current.title}</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )
          ) : (
            <Link
              href={`/modul/${current.key.toLowerCase()}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-navy transition hover:bg-cream"
            >
              Detail Migrasi
            </Link>
          )}
        </div>
      </div>

      {/* Pintasan cepat semua website yang dapat diakses */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-line/70 bg-surface px-4 py-3">
        {items.map((item, idx) => {
          const isCurrent = idx === activeIndex;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => openWebsite(item)}
              onMouseEnter={() => setActiveIndex(idx)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                isCurrent
                  ? 'bg-navy text-cream'
                  : 'border border-line bg-cream/60 text-navy hover:bg-cream'
              }`}
            >
              <span>{item.title}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
