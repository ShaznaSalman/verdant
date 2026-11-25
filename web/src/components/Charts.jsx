// Small, dependency-free SVG charts for the progress and calendar pages.
// One series per chart; hover or keyboard focus shows a tooltip; a table view lives on the page.
import { useEffect, useRef, useState } from 'react';

function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** Label every Nth point plus the last one, skipping a regular label that would crowd the last. */
const showTick = (i, n, every) => i === n - 1 || (i % every === 0 && n - 1 - i >= Math.ceil(every * 0.6));

/** Clean axis maximum and ticks: 0, step, 2*step... */
function niceScale(max, count = 3) {
  if (!max || max <= 0) return { top: 1, ticks: [0, 1] };
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(6)) };
}
const compact = (n) => (n >= 10000 ? `${Math.round(n / 1000)}K` : n.toLocaleString());

function Tooltip({ tip }) {
  if (!tip) return null;
  return (
    <div className="viz-tip" style={{ left: tip.x, top: tip.y }} role="status">
      <b>{tip.value}</b>
      {tip.label && <span>{tip.label}</span>}
      {tip.lines?.map((l) => <span key={l} className="viz-tip-line">{l}</span>)}
    </div>
  );
}

/** Vertical columns from one baseline. data: [{ key, label, value, short, lines? }] */
export function ColumnChart({ data, color = 'var(--viz-1)', height = 170, format = (v) => compact(v), ariaLabel }) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState(null);
  const left = 34, bottom = 22, top = 16;
  const plotW = Math.max(0, width - left - 4), plotH = height - bottom - top;
  const { top: yMax, ticks } = niceScale(Math.max(...data.map((d) => d.value), 0));
  const band = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, band - 2));
  const peak = data.reduce((m, d, i) => (d.value > (data[m]?.value ?? -1) ? i : m), 0);
  const every = Math.ceil(data.length / Math.max(1, Math.floor(plotW / 54)));
  const y = (v) => top + plotH - (v / yMax) * plotH;
  const show = (d, i) => setTip({ x: left + band * i + band / 2, y: y(d.value) - 8, value: format(d.value), label: d.label, lines: d.lines });
  return (
    <div className="viz" ref={ref} onPointerLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={width - 4} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
              <text x={left - 6} y={y(t) + 4} textAnchor="end" className="viz-tick">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = left + band * i + (band - barW) / 2;
            const h = Math.max(0, y(0) - y(d.value));
            const r = Math.min(4, barW / 2, h);
            return (
              <g key={d.key} tabIndex={0} aria-label={`${d.label}: ${format(d.value)}`} onPointerMove={() => show(d, i)} onFocus={() => show(d, i)} onBlur={() => setTip(null)} className="viz-hit">
                <rect x={left + band * i} y={top} width={band} height={plotH} fill="transparent" />
                {h > 0 && <path d={`M${x},${y(0)} V${y(d.value) + r} Q${x},${y(d.value)} ${x + r},${y(d.value)} H${x + barW - r} Q${x + barW},${y(d.value)} ${x + barW},${y(d.value) + r} V${y(0)} Z`} fill={color} className="viz-bar" />}
                {showTick(i, data.length, every) && <text x={left + band * i + band / 2} y={height - 6} textAnchor="middle" className="viz-tick">{d.short}</text>}
              </g>
            );
          })}
          {data[peak]?.value > 0 && <text x={left + band * peak + band / 2} y={y(data[peak].value) - 5} textAnchor="middle" className="viz-val">{format(data[peak].value)}</text>}
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  );
}

/** One line over time with a crosshair. points: [{ key, label, short, value|null }] */
export function LineChart({ points, color = 'var(--viz-1)', height = 170, yMax: fixedMax, format = (v) => `${v}`, ariaLabel }) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState(null);
  const left = 34, bottom = 22, top = 14, right = 10;
  const plotW = Math.max(0, width - left - right), plotH = height - bottom - top;
  const vals = points.filter((p) => p.value != null);
  const { top: yMax, ticks } = fixedMax ? { top: fixedMax, ticks: [0, fixedMax / 2, fixedMax] } : niceScale(Math.max(...vals.map((p) => p.value), 0));
  const x = (i) => left + (points.length > 1 ? (i / (points.length - 1)) * plotW : plotW / 2);
  const y = (v) => top + plotH - (v / yMax) * plotH;
  const idx = points.map((p, i) => (p.value != null ? i : null)).filter((i) => i != null);
  const path = idx.map((i, k) => `${k ? 'L' : 'M'}${x(i)},${y(points[i].value)}`).join(' ');
  const area = idx.length > 1 ? `${path} L${x(idx.at(-1))},${y(0)} L${x(idx[0])},${y(0)} Z` : '';
  const last = idx.at(-1);
  const every = Math.ceil(points.length / Math.max(1, Math.floor(plotW / 54)));
  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left - left) / (plotW || 1);
    const i = Math.round(rel * (points.length - 1));
    const near = idx.reduce((b, j) => (Math.abs(j - i) < Math.abs(b - i) ? j : b), idx[0]);
    if (near != null) setHover(near);
  };
  const h = hover != null ? points[hover] : null;
  return (
    <div className="viz" ref={ref} onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel} onPointerMove={onMove} tabIndex={0}
          onKeyDown={(e) => {
            if (!idx.length) return;
            const k = idx.indexOf(hover ?? last);
            if (e.key === 'ArrowLeft') setHover(idx[Math.max(0, k - 1)]);
            if (e.key === 'ArrowRight') setHover(idx[Math.min(idx.length - 1, k + 1)]);
          }}
          onFocus={() => setHover(last)} onBlur={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} className={t === 0 ? 'viz-base' : 'viz-grid'} />
              <text x={left - 6} y={y(t) + 4} textAnchor="end" className="viz-tick">{format(t)}</text>
            </g>
          ))}
          {points.map((p, i) => showTick(i, points.length, every) && <text key={p.key} x={x(i)} y={height - 6} textAnchor="middle" className="viz-tick">{p.short}</text>)}
          {area && <path d={area} fill={color} opacity="0.1" />}
          {path && <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
          {h && <line x1={x(hover)} x2={x(hover)} y1={top} y2={y(0)} className="viz-cross" />}
          {last != null && <circle cx={x(last)} cy={y(points[last].value)} r="4" fill={color} className="viz-dot" />}
          {h && <circle cx={x(hover)} cy={y(h.value)} r="4" fill={color} className="viz-dot" />}
          {last != null && <text x={Math.min(x(last), width - right - 4)} y={y(points[last].value) - 9} textAnchor="end" className="viz-val">{format(points[last].value)}</text>}
        </svg>
      )}
      <Tooltip tip={h ? { x: x(hover), y: y(h.value) - 10, value: format(h.value), label: h.label } : null} />
    </div>
  );
}

