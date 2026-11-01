import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { api } from './lib/api.js';
import { applyTheme } from './lib/themes.js';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = signed out
  const [config, setConfig] = useState({ categories: [], ai: true });
  const [gardens, setGardens] = useState(null);
  const [gardenId, setGardenIdState] = useState(() => localStorage.getItem('verdant.garden'));
  const [toasts, setToasts] = useState([]);
  const [unread, setUnread] = useState(0);
  const [theme, setThemeState] = useState(() => localStorage.getItem('verdant.look') || 'jungle');
  const [version, setVersion] = useState(0); // bump to make pages refetch

  useLayoutEffect(() => applyTheme(theme), [theme]);
  const setTheme = (t) => { localStorage.setItem('verdant.look', t); setThemeState(t); };

  const toast = useCallback((message, kind = 'ok') => {
    const tid = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id: tid, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== tid)), 3600);
  }, []);

  const refreshGardens = useCallback(async () => {
    const { gardens } = await api('/gardens');
    setGardens(gardens);
    return gardens;
  }, []);

  const refreshUnread = useCallback(() => api('/notifications').then((d) => setUnread(d.unread)).catch(() => {}), []);

  useEffect(() => {
    api('/config').then(setConfig).catch(() => {});
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshGardens();
    refreshUnread();
    // Keep the browser's timezone so quiet hours match where the user is.
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && user.prefs?.tz !== tz) api('/auth/me', { method: 'PATCH', body: { prefs: { tz } } }).then((d) => setUser(d.user)).catch(() => {});
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const garden = useMemo(() => {
    if (!gardens?.length) return null;
    return gardens.find((g) => g.id === gardenId) || gardens[0];
  }, [gardens, gardenId]);

  const setGardenId = (gid) => { localStorage.setItem('verdant.garden', gid); setGardenIdState(gid); };
  const bump = () => setVersion((v) => v + 1);

  const signOut = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null); setGardens(null);
  };

  const value = { user, setUser, config, gardens, garden, setGardenId, refreshGardens, toast, toasts, unread, refreshUnread, theme, setTheme, signOut, version, bump };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

// A little leaf burst from the element that was tapped.
export function celebrate(el, kind) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  const box = document.createElement('div');
  box.className = `burst ${kind === 'water' ? 'water' : ''}`;
  const colours = kind === 'water' ? ['#2b7291', '#a5d0d4', '#c0dfe2'] : ['#3f8a4c', '#a6b934', '#f3ab2c', '#d4502f'];
  box.style.left = `${r.left + r.width / 2}px`;
  box.style.top = `${r.top + r.height / 2}px`;
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('i');
    const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const d = 40 + Math.random() * 40;
    s.style.setProperty('--c', colours[i % colours.length]);
    s.style.setProperty('--x', `${Math.cos(a) * d}px`);
    s.style.setProperty('--y', `${Math.sin(a) * d - 20}px`);
    s.style.setProperty('--r', `${Math.random() * 120 - 60}deg`);
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1000);
}
