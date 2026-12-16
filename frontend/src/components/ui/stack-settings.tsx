'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import './stack-settings.css';

export interface StackSettingsScreen {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  group?: string;
  /** Jika true, tidak muncul di daftar akar (hanya bisa dimasuki lewat push dari layar lain). */
  hiddenFromRoot?: boolean;
  render: (nav: { push: (screenId: string) => void; pop: () => void; popToRoot: () => void }) => ReactNode;
}

export function StackSettingsNav({
  rootTitle = 'Pengaturan',
  rootSubtitle,
  screens,
  headerSlot,
  className = '',
}: {
  rootTitle?: string;
  rootSubtitle?: string;
  screens: StackSettingsScreen[];
  headerSlot?: ReactNode;
  className?: string;
}) {
  const [stack, setStack] = useState<string[]>([]);
  const [dir, setDir] = useState<'push' | 'pop'>('push');

  const screenMap = useMemo(() => {
    const m = new Map<string, StackSettingsScreen>();
    for (const s of screens) m.set(s.id, s);
    return m;
  }, [screens]);

  const push = useCallback(
    (screenId: string) => {
      if (!screenMap.has(screenId)) return;
      setDir('push');
      setStack((prev) => (prev[prev.length - 1] === screenId ? prev : [...prev, screenId]));
    },
    [screenMap]
  );

  const pop = useCallback(() => {
    setDir('pop');
    setStack((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
  }, []);

  const popToRoot = useCallback(() => {
    setDir('pop');
    setStack([]);
  }, []);

  const popToIndex = useCallback((index: number) => {
    setDir('pop');
    setStack((prev) => prev.slice(0, index + 1));
  }, []);

  useEffect(() => {
    if (stack.length === 0) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stack.length, pop]);

  const activeId = stack[stack.length - 1];
  const activeScreen = activeId ? screenMap.get(activeId) ?? null : null;

  const groupedRoot = useMemo(() => {
    const groups = new Map<string, StackSettingsScreen[]>();
    for (const s of screens) {
      if (s.hiddenFromRoot) continue;
      const key = s.group || 'Umum';
      const arr = groups.get(key) ?? [];
      arr.push(s);
      groups.set(key, arr);
    }
    return [...groups.entries()];
  }, [screens]);

  return (
    <div className={`sn-root${className ? ` ${className}` : ''}`}>
      {activeScreen ? (
        <>
          <div className="sn-header">
            <button type="button" className="sn-back-btn" onClick={pop}>
              <span aria-hidden="true">&larr;</span>
              <span>Kembali</span>
            </button>
            <nav className="sn-crumbs" aria-label="Jejak navigasi pengaturan">
              <button type="button" className="sn-crumb-btn" onClick={popToRoot}>
                {rootTitle}
              </button>
              {stack.map((id, i) => {
                const item = screenMap.get(id);
                if (!item) return null;
                const isLast = i === stack.length - 1;
                return (
                  <span key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span aria-hidden="true">/</span>
                    {isLast ? (
                      <span className="sn-crumb-current">{item.title}</span>
                    ) : (
                      <button type="button" className="sn-crumb-btn" onClick={() => popToIndex(i)}>
                        {item.title}
                      </button>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div key={activeScreen.id} className={`sn-pane ${dir === 'push' ? 'is-push' : 'is-pop'}`}>
            {activeScreen.render({ push, pop, popToRoot })}
          </div>
        </>
      ) : (
        <div key="__root__" className={`sn-pane ${dir === 'pop' ? 'is-pop' : ''}`}>
          {headerSlot}
          {rootSubtitle && (
            <p className="sn-detail-sub" style={{ marginBottom: 18 }}>
              {rootSubtitle}
            </p>
          )}
          {groupedRoot.map(([groupName, items]) => (
            <div key={groupName} className="sn-group">
              <h3 className="sn-group-label">{groupName}</h3>
              <div className="sn-list">
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="sn-row"
                    onClick={() => push(item.id)}
                  >
                    <span className="sn-row-main">
                      <span className="sn-row-title">{item.title}</span>
                      {item.subtitle && <span className="sn-row-sub">{item.subtitle}</span>}
                    </span>
                    <span className="sn-row-right">
                      {item.badge && (
                        <span
                          className={`sn-row-badge${/sso.*aktif|aktif.*sso/i.test(item.badge) ? ' is-sso-live' : ''}`}
                        >
                          {/sso.*aktif|aktif.*sso/i.test(item.badge) && (
                            <span className="sn-sso-dot" aria-hidden="true" />
                          )}
                          <span>{item.badge}</span>
                        </span>
                      )}
                      <span className="sn-chevron" aria-hidden="true">
                        &rsaquo;
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
