'use client';

import { Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { NotificationItem } from '@/app/api/v1/notifications/route';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const READ_STORAGE_KEY = 'humanis_notif_read_ids_v1';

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

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setReadIds(loadReadIds());
  }, []);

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
    void fetchNotifications();
    let timer = 0;
    const schedule = () => {
      window.clearInterval(timer);
      if (document.visibilityState === 'visible') {
        timer = window.setInterval(() => {
          void fetchNotifications();
        }, 30_000);
      }
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') void fetchNotifications();
      schedule();
    };
    const onRefresh = () => {
      void fetchNotifications();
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

  return (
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
        <div className="flex items-baseline justify-between gap-4 px-3 py-2">
          <div className="text-sm font-semibold text-foreground">Notifikasi</div>
          {unreadCount > 0 && (
            <button
              type="button"
              className="text-xs font-medium text-navy hover:underline"
              onClick={handleMarkAllAsRead}
            >
              Tandai semua dibaca
            </button>
          )}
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
  );
}
