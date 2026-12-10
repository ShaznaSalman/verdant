// What the sky over the map looks like: the real one where the garden is, unless someone picks another.
import { useEffect, useState } from 'react';
import { api } from './api.js';

const KEY = 'verdant.sky';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

/** Day, night, or the golden half hour around sunrise and sunset. */
function timeNow(forecast) {
  const now = Date.now(), near = 35 * 60000;
  for (const d of forecast?.daily || []) {
    const up = Date.parse(d.sunrise), down = Date.parse(d.sunset);
    if (Math.abs(now - up) < near || Math.abs(now - down) < near) return 'dusk';
    if (now > up && now < down) return 'day';
  }
  if (forecast?.daily?.[0]?.sunrise) return 'night';
  if (forecast) return forecast.current.isDay ? 'day' : 'night';
  const h = new Date().getHours();
  return h >= 6 && h < 18 ? 'day' : 'night';
}

export function useSky(garden) {
  const [pick, setPick] = useState(() => ({ time: 'auto', weather: 'auto', ...read() }));
  const [forecast, setForecast] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => {
    setForecast(null);
    if (garden?.lat == null) return undefined;
    let on = true;
    const load = () => api(`/gardens/${garden.id}/weather`).then((d) => on && setForecast(d.forecast)).catch(() => {});
    load();
    const t = setInterval(load, 15 * 60000);
    return () => { on = false; clearInterval(t); };
  }, [garden?.id, garden?.lat, garden?.lon]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t); }, []);
  const choose = (v) => { const next = { ...pick, ...v }; setPick(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private window */ } };
  return {
    pick, choose, forecast, located: garden?.lat != null,
    time: pick.time === 'auto' ? timeNow(forecast) : pick.time,
    weather: pick.weather === 'auto' ? forecast?.current.icon || 'sun' : pick.weather,
  };
}
