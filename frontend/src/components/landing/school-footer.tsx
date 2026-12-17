'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SentraRobotPoster } from '@/components/robot/SentraRobotPoster';
import '@/app/school-footer.css';

type IconKey = 'phone' | 'whatsapp' | 'email' | 'web' | 'instagram' | 'threads' | 'tiktok' | 'youtube' | 'facebook';
type FooterLink = { label: string; href?: string; detail?: string; icon?: IconKey };

const ICON_PATHS: Record<IconKey, string> = {
  phone: 'M222.37,158.46l-47.11-21.11-.13-.06a16,16,0,0,0-15.17,1.4,8.12,8.12,0,0,0-.75.56L134.87,160c-15.42-7.49-31.34-23.29-38.83-38.51l20.78-24.71c.2-.25.39-.5.57-.77a16,16,0,0,0,1.32-15.06l0-.12L97.54,33.64a16,16,0,0,0-16.62-9.52A56.26,56.26,0,0,0,32,80c0,79.4,64.6,144,144,144a56.26,56.26,0,0,0,55.88-48.92A16,16,0,0,0,222.37,158.46ZM176,208A128.14,128.14,0,0,1,48,80,40.2,40.2,0,0,1,82.87,40a.61.61,0,0,0,0,.12l21,47L83.2,111.86a6.13,6.13,0,0,0-.57.77,16,16,0,0,0-1,15.7c9.06,18.53,27.73,37.06,46.46,46.11a16,16,0,0,0,15.75-1.14,8.44,8.44,0,0,0,.74-.56L168.89,152l47,21.05h0s.08,0,.11,0A40.21,40.21,0,0,1,176,208Z',
  whatsapp: 'M187.58,144.84l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88,40,40,0,0,0,40-40A8,8,0,0,0,187.58,144.84ZM152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155l14.61-9.74,23,11.48A24,24,0,0,1,152,176ZM128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z',
  email: 'M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z',
  web: 'M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm87.62,96H175.79C174,83.49,159.94,57.67,148.41,42.4A88.19,88.19,0,0,1,215.63,120ZM96.23,136h63.54c-2.31,41.61-22.23,67.11-31.77,77C118.45,203.1,98.54,177.6,96.23,136Zm0-16C98.54,78.39,118.46,52.89,128,43c9.55,9.93,29.46,35.43,31.77,77Zm11.36-77.6C96.06,57.67,82,83.49,80.21,120H40.37A88.19,88.19,0,0,1,107.59,42.4ZM40.37,136H80.21c1.82,36.51,15.85,62.33,27.38,77.6A88.19,88.19,0,0,1,40.37,136Zm108,77.6c11.53-15.27,25.56-41.09,27.38-77.6h39.84A88.19,88.19,0,0,1,148.41,213.6Z',
  instagram: 'M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160ZM176,24H80A56.06,56.06,0,0,0,24,80v96a56.06,56.06,0,0,0,56,56h96a56.06,56.06,0,0,0,56-56V80A56.06,56.06,0,0,0,176,24Zm40,152a40,40,0,0,1-40,40H80a40,40,0,0,1-40-40V80A40,40,0,0,1,80,40h96a40,40,0,0,1,40,40ZM192,76a12,12,0,1,1-12-12A12,12,0,0,1,192,76Z',
  threads: 'M186.42,123.65a63.81,63.81,0,0,0-11.13-6.72c-4-29.89-24-39.31-33.1-42.07-19.78-6-42.51,1.19-52.85,16.7a8,8,0,0,0,13.32,8.88c6.37-9.56,22-14.16,34.89-10.27,9.95,3,16.82,10.3,20.15,21a81.05,81.05,0,0,0-15.29-1.43c-13.92,0-26.95,3.59-36.67,10.1C94.3,127.57,88,139,88,152c0,20.58,15.86,35.52,37.71,35.52a48,48,0,0,0,34.35-14.81c6.44-6.7,14-18.36,15.61-37.1.38.26.74.53,1.1.8C186.88,144.05,192,154.68,192,168c0,19.36-20.34,48-64,48-26.73,0-45.48-8.65-57.34-26.44C60.93,175,56,154.26,56,128s4.93-47,14.66-61.56C82.52,48.65,101.27,40,128,40c32.93,0,54,13.25,64.53,40.52a8,8,0,1,0,14.93-5.75C194.68,41.56,167.2,24,128,24,96,24,72.19,35.29,57.34,57.56,45.83,74.83,40,98.52,40,128s5.83,53.17,17.34,70.44C72.19,220.71,96,232,128,232c30.07,0,48.9-11.48,59.4-21.1C200.3,199.08,208,183,208,168,208,149.66,200.54,134.32,186.42,123.65Zm-37.89,38a31.94,31.94,0,0,1-22.82,9.9c-10.81,0-21.71-6-21.71-19.52,0-12.63,12-26.21,38.41-26.21A63.88,63.88,0,0,1,160,128.24C160,142.32,156,153.86,148.53,161.62Z',
  tiktok: 'M224,72a48.05,48.05,0,0,1-48-48,8,8,0,0,0-8-8H128a8,8,0,0,0-8,8V156a20,20,0,1,1-28.57-18.08A8,8,0,0,0,96,130.69V88a8,8,0,0,0-9.4-7.88C50.91,86.48,24,119.1,24,156a76,76,0,0,0,152,0V116.29A103.25,103.25,0,0,0,224,128a8,8,0,0,0,8-8V80A8,8,0,0,0,224,72Zm-8,39.64a87.19,87.19,0,0,1-43.33-16.15A8,8,0,0,1,160,102v54a60,60,0,0,1-120,0c0-25.9,16.64-49.13,40-57.6v27.67A36,36,0,1,0,136,156V32h24.5A64.14,64.14,0,0,0,216,87.5Z',
  youtube: 'M164.44,121.34l-48-32A8,8,0,0,0,104,96v64a8,8,0,0,0,12.44,6.66l48-32a8,8,0,0,0,0-13.32ZM120,145.05V111l25.58,17ZM234.33,69.52a24,24,0,0,0-14.49-16.4C185.56,39.88,131,40,128,40s-57.56-.12-91.84,13.12a24,24,0,0,0-14.49,16.4C19.08,79.5,16,97.74,16,128s3.08,48.5,5.67,58.48a24,24,0,0,0,14.49,16.41C69,215.56,120.4,216,127.34,216h1.32c6.94,0,58.37-.44,91.18-13.11a24,24,0,0,0,14.49-16.41c2.59-10,5.67-28.22,5.67-58.48S236.92,79.5,234.33,69.52Zm-15.49,113a8,8,0,0,1-4.77,5.49c-31.65,12.22-85.48,12-86,12H128c-.54,0-54.33.2-86-12a8,8,0,0,1-4.77-5.49C34.8,173.39,32,156.57,32,128s2.8-45.39,5.16-54.47A8,8,0,0,1,41.93,68c30.52-11.79,81.66-12,85.85-12h.27c.54,0,54.38-.18,86,12a8,8,0,0,1,4.77,5.49C221.2,82.61,224,99.43,224,128S221.2,173.39,218.84,182.47Z',
  facebook: 'M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm8,191.63V152h24a8,8,0,0,0,0-16H136V112a16,16,0,0,1,16-16h16a8,8,0,0,0,0-16H152a32,32,0,0,0-32,32v24H96a8,8,0,0,0,0,16h24v63.63a88,88,0,1,1,16,0Z',
};

const CONTACTS: FooterLink[] = [
  { label: 'Telepon', icon: 'phone', detail: '(021) 87916919', href: 'tel:+622187916919' },
  { label: 'WhatsApp', icon: 'whatsapp', detail: '0851-8256-5755', href: 'https://wa.me/6285182565755' },
  { label: 'Email', icon: 'email', detail: 'info@smktiaranusa.sch.id', href: 'mailto:info@smktiaranusa.sch.id' },
  { label: 'Website', icon: 'web', detail: 'www.smktiaranusa.sch.id', href: 'https://www.smktiaranusa.sch.id/' },
];

const SOCIALS: FooterLink[] = [
  { label: 'Instagram', icon: 'instagram', detail: '@smktinus', href: 'https://www.instagram.com/smktinus/' },
  { label: 'Threads', icon: 'threads', detail: '@smktinus', href: 'https://www.threads.com/@smktinus' },
  { label: 'TikTok', icon: 'tiktok', detail: '@smktinus', href: 'https://www.tiktok.com/@smktinus' },
  { label: 'YouTube', icon: 'youtube', detail: '@smktiaranusa', href: 'https://www.youtube.com/@smktiaranusa' },
  { label: 'Facebook', icon: 'facebook', detail: 'SMK Tiara Nusa' },
];

const PAGES: FooterLink[] = [
  { label: 'Tentang Humanis', href: '#tentang' },
  { label: 'Struktur Sekolah', href: '#struktur' },
  { label: 'Ekosistem Modul', href: '#modul' },
  { label: 'Masuk Gerbang SSO', href: '/masuk' },
];

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  top: 8 + ((i * 37) % 52),
  left: 4 + ((i * 53) % 92),
  delay: -((i * 0.37) % 3.2),
}));

function FooterItem({ item }: { item: FooterLink }) {
  const external = item.href?.startsWith('http');
  const content = (
    <>
      {item.icon ? (
        <svg className="school-footer-icon" width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d={ICON_PATHS[item.icon]} />
        </svg>
      ) : null}
      <span className="school-footer-label">{item.label}</span>
      {item.detail ? <span className="school-footer-detail">{item.detail}</span> : null}
    </>
  );
  if (!item.href) {
    return (
      <li className="school-footer-item is-static" title={`${item.label}: ${item.detail ?? ''}`}>
        {content}
      </li>
    );
  }
  if (item.href.startsWith('/') || item.href.startsWith('#')) {
    return (
      <li className="school-footer-item">
        <Link href={item.href}>{content}</Link>
      </li>
    );
  }
  return (
    <li className="school-footer-item">
      <a href={item.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
        {content}
        {external ? <span className="sr-only"> (membuka tab baru)</span> : null}
      </a>
    </li>
  );
}

export function SchoolFooter() {
  const ref = useRef<HTMLElement | null>(null);
  const [night, setNight] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLive(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const year = new Date().getFullYear();

  return (
    <footer
      ref={ref}
      className={`school-footer${night ? ' is-night' : ''}${live ? ' is-live' : ''}`}
      aria-labelledby="school-footer-title"
    >
      <div className="school-footer-inner">
        <div className="school-footer-brand">
          <h2 id="school-footer-title">SMK Tiara Nusa One</h2>
          <p>Humanis Insight, portal SSO dan monitoring kinerja sekolah</p>
          <p className="school-footer-address">Jl. Situ Jatijajar No. 04, Tapos, Depok 16451</p>
          <p className="school-footer-copy">&copy; {year} SMK Tiara Nusa</p>
        </div>
        <nav className="school-footer-col school-footer-pages" aria-label="Halaman Humanis Insight">
          <h3>Humanis Insight</h3>
          <ul>
            {PAGES.map((item) => (
              <FooterItem key={item.label} item={item} />
            ))}
          </ul>
        </nav>
        <div className="school-footer-col school-footer-contact">
          <h3>Kontak sekolah</h3>
          <ul>
            {CONTACTS.map((item) => (
              <FooterItem key={item.label} item={item} />
            ))}
          </ul>
        </div>
        <div className="school-footer-col school-footer-social">
          <h3>Media sosial</h3>
          <ul>
            {SOCIALS.map((item) => (
              <FooterItem key={item.label} item={item} />
            ))}
          </ul>
        </div>
      </div>

      <div className="school-footer-scene">
        <div className="school-footer-sky" aria-hidden="true">
          <span className="school-footer-sun" />
          {SPARKS.map((spark, i) => (
            <span
              key={i}
              className="school-footer-spark"
              style={{ top: `${spark.top}%`, left: `${spark.left}%`, animationDelay: `${spark.delay.toFixed(2)}s` }}
            />
          ))}
        </div>
        <div className="school-footer-hill" aria-hidden="true" />
        <div className="school-footer-robot" aria-hidden="true">
          <SentraRobotPoster expression={night ? 'idle' : 'wave'} size="md" staticOnly />
        </div>
        <div className="theme-toggle">
          <span className="theme-toggle-label" aria-hidden="true">
            {night ? 'Malam' : 'Siang'}
          </span>
          <button
            type="button"
            role="switch"
            className="theme-switch"
            aria-checked={night}
            aria-label="Mode malam"
            onClick={() => setNight((value) => !value)}
          >
            <span className="theme-switch-track" aria-hidden="true">
              <span className="theme-switch-cloud" />
              <span className="theme-switch-star s1" />
              <span className="theme-switch-star s2" />
              <span className="theme-switch-star s3" />
            </span>
            <span className="theme-switch-thumb" aria-hidden="true">
              <span className="theme-switch-crater c1" />
              <span className="theme-switch-crater c2" />
            </span>
          </button>
        </div>
      </div>
    </footer>
  );
}
