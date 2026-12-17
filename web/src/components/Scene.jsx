// Painted surroundings: the shared gouache filter, hanging vines, jungle clumps and the greenhouse.
import { Leaf, mix } from './brush.jsx';
import { useApp } from '../state.jsx';
import { sceneOf, footOf } from '../lib/themes.js';

/** Mounted once. Wobbles edges like a loaded brush, mottles the colour, then flecks it with dry paint. */
export const GouacheDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
    <filter id="gouache" x="-12%" y="-12%" width="124%" height="124%" colorInterpolationFilters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="wob" />
      <feDisplacementMap in="SourceGraphic" in2="wob" scale="4" xChannelSelector="R" yChannelSelector="G" result="shape" />
      <feTurbulence type="fractalNoise" baseFrequency=".03 .22" numOctaves="2" seed="9" result="brush" />
      <feColorMatrix in="brush" values="0 0 0 0 .04  0 0 0 0 .18  0 0 0 0 .23  2.2 0 0 0 -1" result="streak" />
      <feComposite in="streak" in2="shape" operator="in" result="streaks" />
      <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="2" result="grain" />
      <feColorMatrix in="grain" values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .78  0 9 0 0 -5.9" result="fleck" />
      <feComposite in="fleck" in2="shape" operator="in" result="flecks" />
      <feComponentTransfer in="streaks" result="soft"><feFuncA type="linear" slope=".2" /></feComponentTransfer>
      <feComponentTransfer in="flecks" result="dry"><feFuncA type="linear" slope=".3" /></feComponentTransfer>
      <feMerge><feMergeNode in="shape" /><feMergeNode in="soft" /><feMergeNode in="dry" /></feMerge>
    </filter>
  </svg>
);

const Bloom = ({ x, y, r = 11, f = '#f3ab2c', eye = '#b5452c' }) => <g>{[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx={x} cy={y - r * 0.62} rx={r * 0.3} ry={r * 0.62} fill={a % 120 ? f : mix(f, '#ffffff', 0.2)} transform={`rotate(${a} ${x} ${y})`} />)}<circle cx={x} cy={y} r={r * 0.27} fill={eye} /></g>;

/** A vine hanging from the top edge. */
export function Vine({ f = '#4b8b3f', n = 8, l = 34, w = 10, bloom, style, className = '' }) {
  const pts = Array.from({ length: n }, (_, i) => [70 + Math.sin(i * 0.8) * 9, 14 + i * 27]);
  return (
    <svg className={`vine ${className}`} style={style} viewBox={`0 0 140 ${n * 27 + 40}`} aria-hidden>
      <g filter="url(#gouache)">
        <path d={`M70 -6L${pts.map((p) => p.join(' ')).join('L')}`} stroke={mix(f, '#0b2a36', 0.3)} strokeWidth="3" fill="none" strokeLinejoin="round" />
        {pts.map(([x, y], i) => <g key={i}><Leaf x={x} y={y} l={l - i} w={w} a={-128 - (i % 3) * 8} bend={5} f={f} /><Leaf x={x} y={y + 9} l={l - i} w={w} a={126 + (i % 3) * 8} bend={-5} f={mix(f, i % 2 ? '#0b2a36' : '#f6e27a', 0.16)} />{bloom && i % 2 === 1 && <Bloom x={x + (i % 4 === 1 ? 17 : -17)} y={y + 6} f={bloom} />}</g>)}
        <Leaf x={pts[n - 1][0]} y={pts[n - 1][1]} l={l} w={w} a={180} f={f} />
      </g>
    </svg>
  );
}

/** What hangs from the top edge: leafy vines, blossom branches, string lights, icicles or jellyfish, depending on the theme. */
export function Hang({ kind = 'vine', f, bloom, n = 5, ...rest }) {
  const { style, className = '' } = rest;
  if (kind === 'vine') return <Vine f={f} n={n} bloom={bloom} {...rest} />;
  const pts = Array.from({ length: n }, (_, i) => [70 + Math.sin(i * 0.9) * 10, 14 + i * 27]);
  const box = { className: `vine ${className}`, style, 'aria-hidden': true };
  if (kind === 'blossom') return (
    <svg {...box} viewBox={`0 0 140 ${n * 27 + 30}`}><g filter="url(#gouache)">
      <path d={`M70 -6L${pts.map((p) => p.join(' ')).join('L')}`} stroke={f} strokeWidth="4" fill="none" strokeLinejoin="round" />
      {pts.map(([x, y], i) => <g key={i}><path d={`M${x} ${y - 8}L${x + (i % 2 ? 26 : -26)} ${y + 8}`} stroke={f} strokeWidth="2.6" /><Leaf x={x} y={y} l={20} w={5} a={i % 2 ? -120 : 120} f="#8fb05a" /><Bloom x={x + (i % 2 ? 28 : -28)} y={y + 8} r={15} f={bloom} eye="#fff0c8" /><Bloom x={x + (i % 2 ? -10 : 10)} y={y + 4} r={12} f={mix(bloom, '#ffffff', 0.35)} eye="#f3c04a" /></g>)}
    </g></svg>
  );
  if (kind === 'lights') return (
    <svg {...box} viewBox={`0 0 140 ${n * 27 + 30}`}>
      <path d={`M70 -6L${pts.map((p) => p.join(' ')).join('L')}`} stroke={f} strokeWidth="2.4" fill="none" strokeLinejoin="round" />
      {pts.map(([x, y], i) => { const cx = x + (i % 2 ? 13 : -13), c = [bloom, '#ff9a6a', '#fff0c8'][i % 3]; return <g key={i}><path d={`M${x} ${y - 4}L${cx} ${y}`} stroke={f} strokeWidth="2" /><circle cx={cx} cy={y + 11} r="21" fill={c} opacity=".16" /><path d={`M${cx - 4} ${y}h8v4q7 6 3 14q-7 6 -14 0q-4 -8 3 -14Z`} fill={c} /></g>; })}
    </svg>
  );
  if (kind === 'icicle') return (
    <svg {...box} className={`vine still ${className}`} viewBox="0 0 140 150"><g filter="url(#gouache)">
      <path d="M0 -4H140V10Q120 22 104 12Q88 24 70 13Q50 24 34 12Q16 22 0 10Z" fill={mix(f, '#ffffff', 0.6)} />
      {[[14, 50], [34, 92], [52, 60], [72, 128], [92, 74], [110, 104], [128, 48]].map(([x, l], i) => <g key={x}><path d={`M${x - 8} 8Q${x - 4} ${l * 0.5} ${x} ${l}Q${x + 5} ${l * 0.5} ${x + 8} 8Z`} fill={i % 2 ? f : mix(f, '#5f9ac0', 0.3)} /><path d={`M${x - 2} 14V${l * 0.62}`} stroke="#fff" strokeWidth="2" opacity=".8" strokeLinecap="round" /></g>)}
    </g></svg>
  );
  return (
    <svg {...box} className={`vine jelly ${className}`} viewBox="0 0 140 220"><g filter="url(#gouache)">
      {[-30, -16, -2, 13, 28].map((d, i) => <path key={d} d={`M${70 + d} 92q${i % 2 ? 12 : -12} 26 0 50t0 ${30 + (i % 3) * 16}`} stroke={i % 2 ? f : mix(f, '#ffffff', 0.35)} strokeWidth={i % 2 ? 4 : 6} fill="none" strokeLinecap="round" opacity=".8" />)}
      <path d="M22 92C20 46 44 26 70 26S120 46 118 92Q108 102 98 92Q88 102 78 92Q68 102 58 92Q48 102 38 92Q30 100 22 92Z" fill={f} />
      <path d="M36 78C36 56 48 42 64 38" stroke="#fff" strokeWidth="5" opacity=".55" fill="none" strokeLinecap="round" /><circle cx="82" cy="62" r="5" fill="#fff" opacity=".4" /><circle cx="97" cy="74" r="4" fill="#fff" opacity=".4" />
    </g></svg>
  );
}

