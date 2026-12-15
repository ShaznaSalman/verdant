// Ponds: the fish that swim in them, the flowers that float on them, and the sheet for choosing both.
import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { mix, Leaf } from './brush.jsx';
import { Sheet } from './ui.jsx';
import { cx } from '../lib/util.js';

const CREAM = '#fff3e2', INK = '#1a1418', GOLD = '#f3ab2c';
const Eyes = ({ x = 10, y = 3.4, f = INK }) => <><circle cx={x} cy={-y} r="1.300" fill={f} /><circle cx={x} cy={y} r="1.300" fill={f} /></>;
const Tail = ({ x = -11, children }) => <g transform={`translate(${x} 0)`}><g className="fish-tail">{children}</g></g>;
const Fins = ({ f, x = 4, y = 5, l = 8 }) => <path d={`M${x} ${-y}Q${x - 3} ${-y - l} ${x - 9} ${-y - l + 2}Q${x - 6} ${-y} ${x - 5} ${-y + 1}ZM${x} ${y}Q${x - 3} ${y + l} ${x - 9} ${y + l - 2}Q${x - 6} ${y} ${x - 5} ${y - 1}Z`} fill={f} />;
const body = (w, f) => <path d={`M16 0C14 ${-w} 2 ${-w * 1.15} -12 -1.600V1.600C2 ${w * 1.15} 14 ${w} 16 0Z`} fill={f} />;

/** Every fish is seen from above, nose to the right, about 40 long and centred on 0,0. */
export const FISH = {
  goldfish: { label: 'Goldfish', art: <><Tail><path d="M1 0C-6 -3 -9 -10 -15 -9Q-11 -3 -11 0Q-11 3 -15 9C-9 10 -6 3 1 0Z" fill="#f7a648" /></Tail><Fins f="#f7a648" />{body(7, '#ee7326')}<path d="M9 0H-9" stroke="#ffc46b" strokeWidth="2.400" strokeLinecap="round" /><Eyes /></> },
  koi: { label: 'Koi', size: 1.3, art: <><Tail><path d="M1 0C-6 -3 -8 -8 -13 -8Q-9 -2 -9 0Q-9 2 -13 8C-8 8 -6 3 1 0Z" fill="#fff6ea" /></Tail><Fins f="#fff6ea" />{body(6.6, '#fffaf2')}<path d="M14 -3Q9 -7 5 -6Q4 0 8 4Q13 4 15 1Z" fill="#dd3d22" /><path d="M1 -7Q-7 -6 -8 -2Q-4 3 1 2Q4 -3 1 -7Z" fill="#dd3d22" /><circle cx="-3" cy="4" r="1.700" fill="#2c2a35" /><path d="M15 -2l4 -3M15 2l4 3" stroke="#f3d9c0" strokeWidth="1.100" strokeLinecap="round" /><Eyes /></> },
  shubunkin: { label: 'Shubunkin', art: <><Tail><path d="M1 0C-7 -3 -11 -11 -18 -11Q-12 -3 -12 0Q-12 3 -18 11C-11 11 -7 3 1 0Z" fill="#b9cbe8" /></Tail><Fins f="#c9d7ee" />{body(7, '#8fa8d6')}<path d="M13 -4Q7 -7 4 -5Q5 -1 10 0ZM-1 1Q-7 0 -10 1Q-5 6 0 5Z" fill="#ee7a35" />{[[2, -2], [-5, -3], [5, 4], [-2, 3]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.300" fill="#2c2a45" />)}<Eyes /></> },
  fantail: { label: 'Fantail', art: <><Tail x={-8}><path d="M2 0C-4 -6 -12 -15 -19 -13Q-13 -7 -16 -4Q-10 -2 -10 0Q-10 2 -16 4Q-13 7 -19 13C-12 15 -4 6 2 0Z" fill="#ffd9b0" /><path d="M0 0L-14 -10M0 0L-14 10" stroke="#f2a04a" strokeWidth="1.200" /></Tail><Fins f="#ffd9b0" y={7} />{body(9.500, '#fff1e2')}<path d="M15 -2Q10 -9 3 -9Q0 -2 4 5Q12 8 15 2Z" fill="#ee5a2c" /><Eyes y={5} /></> },
  guppy: { label: 'Guppy', size: 0.72, art: <><Tail x={-7}><path d="M2 0C-4 -4 -9 -12 -17 -11Q-20 0 -17 11C-9 12 -4 4 2 0Z" fill="#e8549a" /><path d="M-3 0L-14 -7M-3 0H-15M-3 0L-14 7" stroke="#ffd25f" strokeWidth="1.600" strokeLinecap="round" /></Tail>{body(5, '#7cc4c4')}<circle cx="-1" r="2.200" fill={GOLD} /><Eyes y={2.6} /></> },
  barb: { label: 'Cherry barb', size: 0.74, art: <><Tail><path d="M1 0C-5 -2 -7 -7 -12 -8Q-8 -2 -8 0Q-8 2 -12 8C-7 7 -5 2 1 0Z" fill="#f08a7a" /></Tail><Fins f="#f08a7a" l={6} />{body(5.400, '#c92f3c')}<path d="M11 0H-11" stroke="#5a1626" strokeWidth="2.400" strokeLinecap="round" /><Eyes y={2.8} /></> },
  betta: { label: 'Fighting fish', size: 0.92, art: <><Tail x={-7}><path d="M3 0C-3 -8 -13 -17 -22 -13Q-18 -8 -24 -5Q-19 0 -24 5Q-18 8 -22 13C-13 17 -3 8 3 0Z" fill="#4a52c8" /><path d="M-1 0L-18 -9M-1 0H-18M-1 0L-18 9" stroke="#e0567a" strokeWidth="1.800" strokeLinecap="round" /></Tail><Fins f="#6a4fb0" l={10} />{body(5.400, '#3a3f9f')}<path d="M10 0H-6" stroke="#7fb0f0" strokeWidth="1.800" strokeLinecap="round" /><Eyes y={2.8} /></> },
  catfish: { label: 'Catfish', size: 1.12, art: <><Tail><path d="M1 0C-6 -2 -8 -6 -13 -6Q-10 0 -13 6C-8 6 -6 2 1 0Z" fill="#4f5560" /></Tail><Fins f="#4f5560" x={6} />{body(7, '#6d7480')}<path d="M12 0H-9" stroke="#8f97a3" strokeWidth="2.600" strokeLinecap="round" /><path d="M15 -2Q20 -4 21 -9M15 2Q20 4 21 9M13 -4Q16 -8 14 -12M13 4Q16 8 14 12" stroke="#3a3f48" strokeWidth="1.200" fill="none" strokeLinecap="round" /><Eyes x={11} y={4} f="#f7e6b0" /></> },
};

// ---- flowers on the water, drawn at (0, 0) where they touch it
const Pad = ({ x = 0, y = 0, r = 13, f = '#4b8b3f', flip }) => <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}><path d={`M0 0L${r} ${-r * 0.16}A${r} ${r * 0.42} 0 1 0 ${r * 0.8} ${r * 0.25}Z`} fill={f} /><path d={`M0 0H${-r * 0.7}M0 0L${-r * 0.3} ${r * 0.28}M0 0L${-r * 0.3} ${-r * 0.28}`} stroke={mix(f, '#f6e27a', 0.5)} strokeWidth="1" strokeLinecap="round" /></g>;
const Cup = ({ x = 0, y = 0, r = 12, f }) => <g transform={`translate(${x} ${y})`}>{[-78, 78, -52, 52, -27, 27, 0].map((a, i) => <Leaf key={a} x={0} y={0} l={r} w={r * 0.27} a={a} bend={0} f={i < 2 ? mix(f, INK, 0.1) : i % 2 ? f : mix(f, '#ffffff', 0.3)} rib={mix(f, '#ffffff', 0.5)} />)}<ellipse cy="-2" rx={r * 0.24} ry={r * 0.16} fill={GOLD} /></g>;
const Lily = ({ f }) => <><Pad x={-7} y={2} r={13} /><Pad x={9} y={4} r={11} f="#7fae4a" flip /><Cup y={1} f={f} /></>;
const Flake = ({ x, y }) => <g><path d={`M${x} ${y + 5}V${y}`} stroke="#4b8b3f" strokeWidth="1.600" />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 3.6} rx="2.200" ry="3.600" fill="#fffdf6" stroke="#f3e6d2" strokeWidth=".7" strokeDasharray="1 1" transform={`rotate(${a} ${x} ${y})`} />)}<circle cx={x} cy={y} r="1.900" fill="#f7c22c" /></g>;
export const FLOATS = {
  lilypink: { label: 'Pink lily', art: <Lily f="#f07fa8" /> }, lilywhite: { label: 'White lily (olu)', art: <Lily f="#fff4ea" /> },
  lilyblue: { label: 'Blue lily (manel)', art: <Lily f="#8086e0" /> }, lilyred: { label: 'Red lily', art: <Lily f="#d8345a" /> },
  lotus: { label: 'Lotus (nelum)', art: <><Pad x={-9} y={3} r={12} /><path d="M2 3V-15M11 4V-7" stroke="#4b8b3f" strokeWidth="2.200" strokeLinecap="round" /><ellipse cx="12" cy="-9" rx="10" ry="4.600" fill="#5f9f5a" /><path d="M12 -9H4M12 -9H20M12 -9V-5" stroke="#b9d48a" strokeWidth="1" /><Cup x={1} y={-14} r={15} f="#f59abb" /></> },
  kumudu: { label: 'Water snowflake (kumudu)', art: <><Pad x={-8} y={3} r={9} /><Pad x={8} y={4} r={9} f="#7fae4a" flip /><Pad x={1} y={-2} r={8} f="#3f7f3f" /><Flake x={-5} y={-5} /><Flake x={6} y={-3} /><Flake x={1} y={-10} /></> },
  hyacinth: { label: 'Water hyacinth', art: <>{[-70, -38, 38, 70].map((a, i) => <Leaf key={a} x={0} y={4} l={15} w={6} a={a} bend={0} f={i % 2 ? '#3f7f3f' : '#5f9f43'} />)}<path d="M0 4V-18" stroke="#4b8b3f" strokeWidth="2.200" />{[[-3, -6], [3, -8], [-3, -12], [3, -14], [0, -19], [0, -10]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="3.400" fill="#a98fe6" />)}<circle cx="0" cy="-11" r="1.500" fill="#f7d04c" /></> },
  lettuce: { label: 'Water lettuce', art: <>{[-80, 80, -50, 50, -22, 22, 0].map((a, i) => <Leaf key={a} x={0} y={4} l={14} w={6.500} a={a} bend={0} f={i % 2 ? '#a3cf6a' : '#7fb84f'} rib="#e4f2b0" />)}</> },
};
export const POND = { fish: { koi: 2, goldfish: 2, shubunkin: 1 }, flowers: ['lilypink', 'lotus', 'kumudu'] };
export const pondOf = (data) => ({ fish: data?.fish || POND.fish, flowers: data?.flowers || POND.flowers });
export const BOWL = { lilybowl: ['lilyblue'], lotusurn: ['lotus'] };

// ---- swimming: each fish keeps to its own wavering loop, so no two follow each other
const rnd = (n) => { const x = Math.sin(n * 78.233 + 3.7) * 43758.5; return x - Math.floor(x); };
const DIP = 0.62; // we look down at an angle, so everything in the water is a little flattened
const loop = (i, rx, ry) => {
  const base = 0.34 + rnd(i) * 0.36, wob = 0.1 + rnd(i + 50) * 0.14, lobes = 2 + (i % 2), turn = rnd(i + 90) * 6.28, way = i % 3 === 1 ? -1 : 1, n = 14;
  const p = Array.from({ length: n }, (_, k) => { const t = (way * k * 6.2832) / n, r = base + wob * Math.sin(lobes * t + turn); return [Math.cos(t) * r * rx, (Math.sin(t) * r * ry) / DIP]; });
  const at = (k) => p[(k + n) % n], f = (v) => v.toFixed(1);
  return `M${p[0].map(f).join(' ')}${p.map((_, k) => { const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; return `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (d[0] - b[0]) / 6)} ${f(c[1] - (d[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; }).join('')}Z`;
};

/** Fish in an ellipse of water at (cx, cy). `scale` is the size of a fish. Not inside the paint filter: that would repaint every frame. */
export function Swim({ fish, cx: x, cy: y, rx, ry, scale = 1 }) {
  const all = Object.entries(fish).flatMap(([k, n]) => (FISH[k] ? Array.from({ length: n }, () => k) : [])).slice(0, 14);
  return (
    <g className="swim">
      {[0, 1].map((i) => <ellipse key={i} className="ripple" cx={x + (i ? 0.34 : -0.4) * rx} cy={y + (i ? -0.2 : 0.3) * ry} rx={rx * 0.17} ry={ry * 0.17} style={{ '--w': `${-i * 3.4}s` }} />)}
      <g transform={`translate(${x} ${y}) scale(1 ${DIP})`}>
        {all.map((k, i) => {
          const s = scale * (FISH[k].size || 1) * (0.88 + rnd(i + 7) * 0.24);
          return <g key={i} className="fish" style={{ offsetPath: `path('${loop(i, rx, ry)}')`, '--t': `${(12 + rnd(i + 20) * 11).toFixed(1)}s`, '--w': `${(-rnd(i + 31) * 24).toFixed(1)}s`, '--wag': `${(0.42 + rnd(i + 3) * 0.3).toFixed(2)}s` }}><g transform={`scale(${s})`}>{FISH[k].art}</g></g>;
        })}
      </g>
    </g>
  );
}

