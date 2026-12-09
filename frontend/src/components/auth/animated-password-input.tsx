'use client';

/**
 * Kolom kata sandi dengan animasi tampil/sembunyi per karakter (karakter berputar menjadi titik) dan
 * ikon mata yang berubah bentuk. Diadaptasi dari komponen PasswordInput + TextRoll + EyeIcon yang
 * memakai motion/react dan flubber; di sini ditulis ulang dengan CSS transisi supaya tanpa dependensi baru.
 *
 * - Input asli tetap type="password" (teks transparan) agar pengelola kata sandi dan autofill bekerja.
 * - Lapisan di atasnya hanya dekoratif (aria-hidden) dan ikut menggeser posisi saat teks panjang.
 * - Karakter asli hanya ada di lapisan selama ditampilkan atau sedang beranimasi menutup;
 *   setelah tertutup, lapisan hanya berisi titik.
 * - Cincin fokus muncul untuk keyboard saja, tidak saat diklik dengan tetikus.
 */

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';

const CHAR_DELAY = 0.045;
const DURATION = 0.45;

type Props = {
  readonly id: string;
  readonly name: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly tabIndex?: number;
  readonly autoComplete?: string;
  readonly required?: boolean;
};

export function AnimatedPasswordInput({ id, name, value, onChange, placeholder, tabIndex, autoComplete = 'current-password', required }: Props) {
  const [visible, setVisible] = useState(false);
  const [keepReal, setKeepReal] = useState(false);
  const [scrollLeft, setScrollLeft] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const toggleId = `${id}-toggle`;

  const syncScroll = useCallback(() => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      if (inputRef.current) setScrollLeft(inputRef.current.scrollLeft);
    });
  }, []);

  useEffect(() => () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
  }, []);

  // Simpan karakter asli selama animasi menutup berjalan, lalu buang dari lapisan.
  useEffect(() => {
    if (visible) {
      setKeepReal(true);
      return;
    }
    const ms = (DURATION + value.length * CHAR_DELAY) * 1000 + 60;
    const timer = window.setTimeout(() => setKeepReal(false), ms);
    return () => window.clearTimeout(timer);
    // panjang nilai hanya dipakai untuk lama animasi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const chars = value.split('');
  const showReal = visible || keepReal;

  return (
    <div ref={boxRef} className="pw-field">
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="password"
        value={value}
        required={required}
        tabIndex={tabIndex}
        autoComplete={autoComplete}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        aria-describedby={toggleId}
        className="pw-input"
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onChange(event.target.value);
          syncScroll();
        }}
        onSelect={syncScroll}
        onKeyUp={syncScroll}
        onClick={syncScroll}
        onScroll={syncScroll}
        onMouseDown={() => boxRef.current?.setAttribute('data-mouse-focus', 'true')}
        onBlur={() => boxRef.current?.removeAttribute('data-mouse-focus')}
      />
      <div aria-hidden="true" className="pw-overlay">
        <div className="pw-overlay-clip">
          <span className={`pw-roll${visible ? '' : ' is-masked'}`} style={{ transform: `translateX(-${scrollLeft}px)` }}>
            {chars.map((ch, i) => {
              const glyph = ch === ' ' ? ' ' : ch;
              return (
                <span key={i} className="pw-char" style={{ ['--d' as string]: `${i * CHAR_DELAY}s` }}>
                  <span className="pw-char-real">{showReal ? glyph : '•'}</span>
                  <span className="pw-char-dot">•</span>
                  <span className="pw-char-space">{showReal ? glyph : '•'}</span>
                </span>
              );
            })}
          </span>
        </div>
      </div>
      <button
        type="button"
        id={toggleId}
        className={`pw-toggle${visible ? ' is-open' : ''}`}
        tabIndex={tabIndex}
        aria-controls={id}
        aria-pressed={visible}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        onClick={() => setVisible((v) => !v)}
      >
        <EyeIcon open={visible} />
      </button>
    </div>
  );
}

/** Ikon mata: pupil berganti bentuk, garis coret ditarik keluar saat dibuka (pathLength + dashoffset). */
function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`pw-eye${open ? ' is-open' : ''}`}
      aria-hidden="true"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path className="pw-eye-pupil-closed" d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path
        className="pw-eye-pupil-open"
        d="M12 15C13.6569 15 15 13.6569 15 12C15 10.3431 13.6569 9 12 9C10.3431 9 9 10.3431 9 12C9 13.6569 10.3431 15 12 15Z"
      />
      <path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
      <path className="pw-eye-full" d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <path className="pw-eye-strike" d="m2 2 20 20" pathLength={1} />
    </svg>
  );
}
