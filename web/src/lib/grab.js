// Dragging for the garden map, with a mouse, a pen or a finger.
// A mouse drags as soon as it moves. A finger has to rest for a moment first, so swiping still scrolls the page.
import { useCallback, useEffect, useRef, useState } from 'react';

const HOLD = 230;

/** Returns [held, start]. `start(event, item)` goes on pointerdown. `held` is { item, dx, dy, cx, cy } while something is being dragged. */
export function useGrab(onDrop) {
  const [held, setHeld] = useState(null);
  const g = useRef(null), drop = useRef(onDrop);
  drop.current = onDrop;

  useEffect(() => {
    let dropped = 0;
    const lift = (s) => { s.live = true; navigator.vibrate?.(12); setHeld({ item: s.item, dx: 0, dy: 0, cx: s.cx, cy: s.cy }); };
    const end = () => { clearTimeout(g.current?.timer); g.current = null; setHeld(null); };
    const move = (e) => {
      const s = g.current; if (!s || e.pointerId !== s.pid) return;
      const dx = e.clientX - s.x, dy = e.clientY + window.scrollY - s.y, far = Math.hypot(dx, dy);
      s.cx = e.clientX; s.cy = e.clientY;
      if (!s.live) {
        if (s.touch) { if (far > 9) end(); return; }
        if (far < 5) return;
        lift(s);
      }
      s.moved = s.moved || far > 5;
      setHeld({ item: s.item, dx, dy, cx: e.clientX, cy: e.clientY });
    };
    const up = (e) => {
      const s = g.current; if (!s || e.pointerId !== s.pid) return;
      if (s.live && s.moved) { dropped = Date.now(); drop.current(s.item, { dx: e.clientX - s.x, dy: e.clientY + window.scrollY - s.y, cx: e.clientX, cy: e.clientY }); }
      end();
    };
    const cancel = (e) => { if (g.current?.pid === e.pointerId) end(); };
    const still = (e) => { if (g.current?.live) e.preventDefault(); }; // no scrolling or long-press menu mid-drag
    const click = (e) => { if (Date.now() - dropped < 350) { dropped = 0; e.preventDefault(); e.stopPropagation(); } }; // a drop is not a tap
    const esc = (e) => { if (e.key === 'Escape' && g.current?.live) end(); };
    g.lift = lift;
    const roll = setInterval(() => {
      const s = g.current; if (!s?.live || !s.moved) return;
      const by = s.cy > window.innerHeight - 90 ? 6 : s.cy < 70 ? -6 : 0, was = window.scrollY;
      if (!by) return;
      window.scrollBy(0, by);
      if (window.scrollY !== was) setHeld({ item: s.item, dx: s.cx - s.x, dy: s.cy + window.scrollY - s.y, cx: s.cx, cy: s.cy });
    }, 16);
    const on = [['pointermove', move], ['pointerup', up], ['pointercancel', cancel], ['touchmove', still, { passive: false }], ['contextmenu', still], ['click', click, true], ['keydown', esc]];
    on.forEach(([n, f, o]) => window.addEventListener(n, f, o));
    return () => { clearInterval(roll); clearTimeout(g.current?.timer); on.forEach(([n, f, o]) => window.removeEventListener(n, f, o)); };
  }, []);

  const start = useCallback((e, item) => {
    if (e.button || g.current) return;
    const s = { item, pid: e.pointerId, touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY + window.scrollY, cx: e.clientX, cy: e.clientY };
    g.current = s;
    if (s.touch) s.timer = setTimeout(() => { if (g.current === s) g.lift(s); }, HOLD);
  }, []);
  return [held, start];
}
