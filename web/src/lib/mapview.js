// Moving around the garden map: sliding, zooming and flying to an area.
// The home garden is the box from 0 to 100 on both axes. The world is three of those boxes wide and two deep.
import { useCallback, useEffect, useRef, useState } from 'react';

export const WORLD = { x0: -100, x1: 200, y0: 0, y1: 200 };
/** `at` is the box each area fills, counted from the home garden. */
export const AREAS = [
  { id: 'home', label: 'Home garden', at: [0, 0] }, { id: 'woods', label: 'Woodland', at: [-1, 0] }, { id: 'meadow', label: 'Meadow', at: [1, 0] },
  { id: 'lake', label: 'Lakeside', at: [-1, 1] }, { id: 'fields', label: 'Veg fields', at: [0, 1] }, { id: 'orchard', label: 'Orchard', at: [1, 1] },
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const MAX = 1.7;

/** `busy()` says whether something is being dragged, which a moving finger must not turn into a slide. */
export function useMapView(frame, world, ready, busy) {
  const v = useRef({ x: 0, y: 0, z: 1 });
  const [area, setArea] = useState('home'); // the area in the middle, or 'all' when zoomed right out
  const isBusy = useRef(busy); isBusy.current = busy;

  const cell = () => [world.current.offsetWidth, world.current.offsetHeight];
  const fit = () => { const f = frame.current, [w, h] = cell(); return Math.min(f.clientWidth / (w * 3), f.clientHeight / (h * 2)); };

  const apply = useCallback((n, glide) => {
    const f = frame.current, el = world.current; if (!f || !el) return;
    const [w, h] = cell(), fw = f.clientWidth, fh = f.clientHeight, z = clamp(n.z, fit(), MAX);
    const hold = (p, size, lo, hi) => (size * (hi - lo) <= p.room ? (p.room - size * (hi + lo)) / 2 : clamp(p.v, p.room - size * hi, -size * lo));
    const x = hold({ v: n.x, room: fw }, w * z, -1, 2), y = hold({ v: n.y, room: fh }, h * z, 0, 2);
    v.current = { x, y, z };
    el.style.transition = glide ? 'transform .6s cubic-bezier(.3, .8, .3, 1)' : 'none';
    el.style.transform = `translate(${x}px, ${y}px) scale(${z})`;
    el.style.setProperty('--inv', 1 / z); el.style.setProperty('--lz', z < 1 ? Math.min(1 / z, 1.45) : 1 / Math.sqrt(z));
    f.classList.toggle('far', z < 0.52);
    const cx = Math.floor((fw / 2 - x) / (w * z)), cy = Math.floor((fh / 2 - y) / (h * z));
    setArea(z < 0.52 ? 'all' : AREAS.find((a) => a.at[0] === cx && a.at[1] === cy)?.id || 'home');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Zooms while keeping the point (px, py) of the frame still. */
  const zoomAt = useCallback((z, px, py, glide) => {
    const o = v.current, to = clamp(z, fit(), MAX), k = to / o.z;
    apply({ z: to, x: px - (px - o.x) * k, y: py - (py - o.y) * k }, glide);
  }, [apply]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomBy = (k) => zoomAt(v.current.z * k, frame.current.clientWidth / 2, frame.current.clientHeight / 2, true);

  const flyTo = useCallback((id, glide = true) => {
    const f = frame.current, [w, h] = cell(), a = AREAS.find((q) => q.id === id);
    if (!a) return apply({ x: 0, y: 0, z: 0 }, glide);
    const z = clamp(f.clientHeight / h, 0.72, 1);
    apply({ z, x: f.clientWidth / 2 - (a.at[0] + 0.5) * w * z, y: f.clientHeight / 2 - (a.at[1] + 0.5) * h * z }, glide);
  }, [apply]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Slides just far enough to bring an element fully into the frame. */
  const reveal = useCallback((el) => {
    if (!el) return;
    const r = el.getBoundingClientRect(), f = frame.current.getBoundingClientRect(), pad = 14;
    const dx = r.left < f.left + pad ? f.left + pad - r.left : r.right > f.right - pad ? f.right - pad - r.right : 0;
    const dy = r.top < f.top + pad ? f.top + pad - r.top : r.bottom > f.bottom - pad ? f.bottom - pad - r.bottom : 0;
    if (dx || dy) apply({ ...v.current, x: v.current.x + dx, y: v.current.y + dy }, true);
  }, [apply]); // eslint-disable-line react-hooks/exhaustive-deps

