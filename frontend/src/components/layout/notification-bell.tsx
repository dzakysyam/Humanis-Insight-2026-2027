'use client';

import { Bell, BellRing, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { NotificationItem } from '@/app/api/v1/notifications/route';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const READ_STORAGE_KEY = 'humanis_notif_read_ids_v1';
const GLASS_REMINDER_SESSION_KEY = 'humanis_glass_reminder_v2';

function Dot({ className }: { className?: string }) {
  return (
    <svg
      width="6"
      height="6"
      fill="currentColor"
      viewBox="0 0 6 6"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="3" cy="3" r="3" />
    </svg>
  );
}

function formatRelativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'Baru saja';
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );
}

function loadReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(READ_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveReadIds(set: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(READ_STORAGE_KEY, JSON.stringify([...set].slice(-200)));
  } catch {
    // Abaikan bila localStorage penuh/diblokir.
  }
}

export function NotificationBell({ canMonitorReports = true }: { canMonitorReports?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [glassOpen, setGlassOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setReadIds(loadReadIds());
    if (!canMonitorReports) return undefined;
    try {
      if (window.sessionStorage.getItem(GLASS_REMINDER_SESSION_KEY)) return;
      const timer = window.setTimeout(() => {
        setGlassOpen(true);
      }, 650);
      return () => window.clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, [canMonitorReports]);

  const dismissGlass = () => {
    try {
      window.sessionStorage.setItem(GLASS_REMINDER_SESSION_KEY, '1');
    } catch {
      // Abaikan bila storage tidak tersedia.
    }
    setGlassOpen(false);
  };

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const body = (await res.json()) as { data?: { items?: NotificationItem[] } };
      if (body.data?.items) {
        setItems(body.data.items);
      }
    } catch {
      // Abaikan gangguan jaringan sementara.
    }
  }, []);

  useEffect(() => {
    let lastFetchedAt = 0;
    const maybeFetch = (force = false) => {
      if (!force && lastFetchedAt > 0 && Date.now() - lastFetchedAt < 30_000) return;
      lastFetchedAt = Date.now();
      void fetchNotifications();
    };
    maybeFetch(true);
    let timer = 0;
    const schedule = () => {
      window.clearInterval(timer);
      if (document.visibilityState === 'visible') {
        timer = window.setInterval(() => {
          maybeFetch(true);
        }, 60_000);
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') maybeFetch(false);
      schedule();
    };
    const onRefresh = () => {
      maybeFetch(true);
    };
    schedule();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onRefresh);
    window.addEventListener('humanis:notifications-refresh', onRefresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onRefresh);
      window.removeEventListener('humanis:notifications-refresh', onRefresh);
    };
  }, [fetchNotifications]);

  const unreadCount = useMemo(
    () => items.filter((item) => !readIds.has(item.id)).length,
    [items, readIds],
  );

  const handleMarkAllAsRead = () => {
    const next = new Set(readIds);
    for (const item of items) next.add(item.id);
    setReadIds(next);
    saveReadIds(next);
  };

  const handleNotificationClick = (item: NotificationItem) => {
    const next = new Set(readIds);
    next.add(item.id);
    setReadIds(next);
    saveReadIds(next);
    setOpen(false);
    router.push(item.href);
  };

  const topItems = useMemo(() => items.slice(0, 2), [items]);

  return (
    <>
    <Popover open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (nextOpen) void fetchNotifications(); }}>
      <PopoverTrigger asChild>
        <Button
          size="icon"
          variant="outline"
          className="relative"
          aria-label="Buka notifikasi"
        >
          <Bell size={16} strokeWidth={2} aria-hidden="true" />
          {unreadCount > 0 && (
            <Badge className="absolute -top-2 left-full min-w-5 -translate-x-1/2 px-1">
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-1">
        <div className="flex items-baseline justify-between gap-2 px-3 py-2">
          <div className="text-sm font-semibold text-foreground">Notifikasi</div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              className="text-xs font-medium text-navy hover:underline"
              onClick={() => {
                setOpen(false);
                setGlassOpen(true);
              }}
            >
              Pengingat
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-navy hover:underline"
                onClick={handleMarkAllAsRead}
              >
                Tandai dibaca
              </button>
            )}
          </div>
        </div>
        <div
          role="separator"
          aria-orientation="horizontal"
          className="-mx-1 my-1 h-px bg-border"
        />
        {items.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            Belum ada notifikasi laporan atau feedback terbaru.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {items.map((item) => {
              const unread = !readIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent"
                >
                  <div className="relative flex items-start pe-3">
                    <div className="flex-1 space-y-1">
                      <button
                        type="button"
                        className="text-left text-foreground/85 after:absolute after:inset-0"
                        onClick={() => handleNotificationClick(item)}
                      >
                        <span className="font-medium text-foreground hover:underline">
                          {item.actor}
                        </span>{' '}
                        {item.action}{' '}
                        <span className="font-medium text-foreground hover:underline">
                          {item.target}
                        </span>
                        .
                      </button>
                      {item.note ? (
                        <p className="line-clamp-2 text-xs text-muted-foreground">{item.note}</p>
                      ) : null}
                      <div className="text-xs text-muted-foreground">
                        {formatRelativeTime(item.timestamp)}
                      </div>
                    </div>
                    {unread && (
                      <div className="absolute end-0 self-center text-navy">
                        <span className="sr-only">Belum dibaca</span>
                        <Dot />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PopoverContent>
    </Popover>
    {glassOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pengingat pelaporan Humanis Insight"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              background: 'rgba(10, 15, 24, 0.34)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: '396px',
                borderRadius: '28px',
                overflow: 'hidden',
                color: '#0f172a',
                background: 'linear-gradient(160deg, rgba(255,255,255,0.88) 0%, rgba(246,249,255,0.8) 100%)',
                backdropFilter: 'blur(28px) saturate(190%)',
                WebkitBackdropFilter: 'blur(28px) saturate(190%)',
                border: '1px solid rgba(255,255,255,0.8)',
                boxShadow: '0 28px 60px -18px rgba(10,20,38,0.38), inset 0 1px 0 rgba(255,255,255,0.95), 0 0 0 1px rgba(15,23,42,0.06)',
              }}
            >
              <div style={{ padding: '24px 22px 18px', textAlign: 'center' }}>
                <button
                  type="button"
                  aria-label="Tutup pengingat"
                  onClick={dismissGlass}
                  style={{
                    position: 'absolute',
                    top: '14px',
                    right: '14px',
                    width: '30px',
                    height: '30px',
                    borderRadius: '999px',
                    border: 0,
                    background: 'rgba(15,23,42,0.07)',
                    color: '#475569',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={15} />
                </button>
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    margin: '0 auto',
                    borderRadius: '14px',
                    display: 'grid',
                    placeItems: 'center',
                    background: 'rgba(18,53,104,0.1)',
                    color: '#123568',
                  }}
                >
                  <BellRing size={22} />
                </div>
                <p style={{ margin: '12px 0 0', fontSize: '11px', fontWeight: 700, letterSpacing: '0.11em', textTransform: 'uppercase', color: '#123568' }}>
                  Ringkasan Masuk · Humanis Insight
                </p>
                <h2 style={{ margin: '6px 0 0', fontSize: '18px', fontWeight: 700, letterSpacing: '-0.02em', color: '#0f172a' }}>
                  {unreadCount > 0 ? `Ada ${unreadCount} pembaruan dari bidang` : 'Pantauan laporan seluruh bidang'}
                </h2>
                {topItems.length > 0 ? (
                  <div style={{ marginTop: '12px', display: 'grid', gap: '8px', textAlign: 'left' }}>
                    {topItems.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => {
                          setGlassOpen(false);
                          handleNotificationClick(it);
                        }}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: '16px',
                          background: 'rgba(255,255,255,0.78)',
                          border: '1px solid rgba(15,23,42,0.08)',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {it.actor} · {it.target}
                        </div>
                        {it.note ? <div style={{ marginTop: '2px', color: '#475569' }}>{it.note}</div> : null}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: '8px 0 0', fontSize: '13.5px', lineHeight: 1.55, color: '#475569' }}>
                    Periksa progres laporan dari SENTRA, Tracer Study, E-Point, PRESTA, dan RIASEC atau kirim arahan tindak lanjut.
                  </p>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid rgba(15,23,42,0.09)', background: 'rgba(255,255,255,0.45)' }}>
                <button
                  type="button"
                  onClick={dismissGlass}
                  style={{
                    minHeight: '48px',
                    border: 0,
                    borderRight: '1px solid rgba(15,23,42,0.09)',
                    background: 'transparent',
                    fontSize: '13.5px',
                    fontWeight: 600,
                    color: '#475569',
                    cursor: 'pointer',
                  }}
                >
                  Nanti saja
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissGlass();
                    router.push('/humanis/monitoring');
                  }}
                  style={{
                    minHeight: '48px',
                    border: 0,
                    background: 'transparent',
                    fontSize: '13.5px',
                    fontWeight: 700,
                    color: '#123568',
                    cursor: 'pointer',
                  }}
                >
                  Buka Monitoring
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null}
    </>
  );
}
