'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import TeamLanyardRail, { type LanyardMember } from '@/components/ui/team-lanyard-rail';

const POLL_MS = 30_000;

function signatureOf(items: readonly LanyardMember[]): string {
  return items.map((m) => `${m.id}|${m.image}|${m.name}|${m.role}`).join('\n');
}

export function StrukturSekolahRail({
  initialMembers,
  eyebrow = 'Struktur SMK Tiara Nusa · Pimpinan, Pendidik & Staf',
  heading = 'Tim pengelola layanan sekolah',
  caption = 'Geser kartu atau klik untuk melihat peran tiap bidang. Foto otomatis mengikuti unggahan profil staf.',
  className,
}: {
  readonly initialMembers: readonly LanyardMember[];
  readonly eyebrow?: string;
  readonly heading?: string;
  readonly caption?: string;
  readonly className?: string;
}) {
  const [members, setMembers] = useState<LanyardMember[]>(() => [...initialMembers]);
  const sigRef = useRef<string>(signatureOf(initialMembers));

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/publik/struktur', { cache: 'no-store' });
      if (!response.ok) return;
      const body = (await response.json()) as { data?: { members?: LanyardMember[] } };
      const next = body.data?.members;
      if (!Array.isArray(next)) return;
      const nextSig = signatureOf(next);
      if (nextSig !== sigRef.current) {
        sigRef.current = nextSig;
        setMembers(next);
      }
    } catch {
      // Abaikan gangguan jaringan sementara saat polling.
    }
  }, []);

  useEffect(() => {
    let timer = 0;
    const schedule = () => {
      window.clearInterval(timer);
      if (document.visibilityState === 'visible') {
        timer = window.setInterval(() => {
          void refresh();
        }, POLL_MS);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void refresh();
      schedule();
    };
    const onFocus = () => {
      void refresh();
    };

    schedule();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('humanis-profile-photo');
        channel.onmessage = () => {
          void refresh();
        };
      }
    } catch {
      channel = null;
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      channel?.close();
    };
  }, [refresh]);

  if (members.length === 0) {
    return (
      <section className={`px-6 py-8 text-center ${className ?? ''}`}>
        <p className="text-[11px] font-medium tracking-[0.28em] text-muted uppercase">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-medium tracking-tight text-navy">{heading}</h2>
        <p className="mt-2 text-sm text-muted">Data struktur staf SMK Tiara Nusa belum tersedia.</p>
      </section>
    );
  }

  return (
    <TeamLanyardRail
      items={[...members]}
      eyebrow={eyebrow}
      heading={heading}
      caption={caption}
      labels={{ flip: '', back: '', show: 'Tampilkan' }}
      autoplay
      className={className}
    />
  );
}
