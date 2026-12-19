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

/** Other things that grow from the ground, used by Clump. */
const GROUND = {
  pine: (f) => [[58, 150, 0.72], [130, 214, 1], [204, 170, 0.8], [268, 196, 0.9]].map(([x, h, s], i) => { const c = i % 2 ? f : mix(f, '#0b2a36', 0.12); return <g key={x}>{[0, 1, 2, 3].map((k) => { const y = 240 - h * 0.22 * k, w = (46 - k * 9) * s; return <g key={k}><path d={`M${x} ${y - h * 0.36}L${x + w} ${y}H${x - w}Z`} fill={c} /><path d={`M${x} ${y - h * 0.36}L${x + w * 0.46} ${y - h * 0.2}Q${x + w * 0.2} ${y - h * 0.24} ${x} ${y - h * 0.17}Q${x - w * 0.2} ${y - h * 0.24} ${x - w * 0.46} ${y - h * 0.2}Z`} fill={mix(c, '#ffffff', 0.22)} /></g>; })}</g>; }),
  cacti: (f) => [[70, 112, 0.85, 1], [170, 152, 1.1, -1], [262, 94, 0.78, 1]].map(([x, h, s, d], i) => { const c = i % 2 ? f : mix(f, '#0b2a36', 0.14), w = 26 * s; return <g key={x} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={`M${x} 250V${240 - h}`} /><path strokeWidth={w * 0.72} d={`M${x} ${240 - h * 0.4}h${d * 38 * s}v${-h * 0.32}M${x} ${240 - h * 0.28}h${-d * 34 * s}v${-h * 0.24}`} /><path d={`M${x - w * 0.18} 236V${246 - h}M${x + w * 0.18} 236V${246 - h}`} stroke={mix(c, '#fff0c8', 0.2)} strokeWidth="2" strokeDasharray="2 8" /></g>; }),
  blooms: (f, accents) => [[40, 120, -8], [86, 178, 4], [132, 140, -4], [176, 200, 6], [222, 150, -3], [270, 174, 8], [300, 108, 10]].map(([x, h, d], i) => <g key={x}><path d={`M${160 + (x - 160) * 0.7} 242Q${x} ${240 - h * 0.5} ${x + d} ${240 - h}`} stroke={f} strokeWidth="4" fill="none" /><Leaf x={x - (x - 160) * 0.12} y={222} l={h * 0.5} w={8} a={-26} f={f} glow={0.1} /><Leaf x={x - (x - 160) * 0.12} y={216} l={h * 0.44} w={8} a={28} f={mix(f, '#0b2a36', 0.1)} glow={0.1} /><Bloom x={x + d} y={240 - h} r={24 - (i % 3) * 4} f={accents[i % accents.length]} eye={mix(accents[(i + 1) % accents.length], '#fff0c8', 0.5)} /></g>),
  kelp: (f) => [[40, 160], [92, 214], [140, 176], [190, 228], [238, 182], [284, 148]].map(([x, h], i) => { const c = i % 2 ? f : mix(f, '#f6e27a', 0.12), s = i % 2 ? 1 : -1; return <g key={x}><path d={`M${x} 244C${x + 26 * s} ${240 - h * 0.3} ${x - 26 * s} ${240 - h * 0.62} ${x + 6 * s} ${240 - h}`} stroke={c} strokeWidth="7" fill="none" strokeLinecap="round" />{[0.16, 0.34, 0.52, 0.7, 0.86].map((k, j) => <Leaf key={k} x={x + Math.sin(k * 6.28) * 11 * s} y={240 - h * k} l={40 - j * 3} w={8} a={(j % 2 ? -1 : 1) * 48} f={c} glow={0.12} />)}</g>; }),
  coral: (f) => [[78, 1], [168, 1.35], [256, 0.95]].map(([x, s], i) => { const c = i % 2 ? f : mix(f, '#fff0c8', 0.12); return <g key={x} transform={`translate(${x} 244) scale(${s})`} stroke={c} strokeWidth="13" fill="none" strokeLinecap="round"><path d="M0 4V-70M0 -24Q-34 -34 -32 -80M0 -42Q32 -46 32 -98M-30 -56Q-52 -60 -54 -88M0 -70Q-14 -84 -12 -112M31 -74Q54 -78 56 -104" /><path d="M0 -10V-60M-31 -66V-76M32 -80V-92" stroke={mix(c, '#ffffff', 0.35)} strokeWidth="3" strokeDasharray="1 9" /></g>; }),
  lavender: (f) => [-44, -33, -22, -12, -2, 8, 18, 29, 40].map((a, i) => <g key={a} transform={`rotate(${a} 160 262)`}><path d={`M160 244V${64 + (i % 3) * 20}`} stroke={mix(f, '#4f7a5a', 0.55)} strokeWidth="3.6" />{[0, 1, 2, 3, 4, 5].map((k) => <g key={k}><ellipse cx="153" cy={64 + (i % 3) * 20 + k * 13} rx={5 + k * 0.7} ry="7.500" fill={k % 2 ? f : mix(f, '#ffffff', 0.16)} /><ellipse cx="167" cy={68 + (i % 3) * 20 + k * 13} rx={5 + k * 0.7} ry="7.500" fill={k % 2 ? mix(f, '#ffffff', 0.1) : f} /></g>)}<ellipse cx="160" cy={54 + (i % 3) * 20} rx="5" ry="8" fill={mix(f, '#ffffff', 0.2)} /></g>),
};

/** A clump of big leaves rising from the ground. */
export function Clump({ f = '#1a5a5a', kind = 'broad', glow = 0.08, accents = ['#f58fb0', '#f3ab2c'], style, className = '' }) {
  if (GROUND[kind]) return <svg className={`clump ${className}`} style={style} viewBox="0 0 320 240" aria-hidden><g filter="url(#gouache)">{GROUND[kind](f, accents)}</g></svg>;
  const fans = { broad: [-74, -50, -27, -5, 18, 42, 66], blade: [-62, -46, -31, -17, -4, 10, 24, 39, 56], fern: [-70, -44, -18, 8, 34, 62] }[kind];
  return (
    <svg className={`clump ${className}`} style={style} viewBox="0 0 320 240" aria-hidden>
      <g filter="url(#gouache)">
        {fans.map((a, i) => kind === 'fern'
          ? <g key={a} transform={`rotate(${a} 160 240)`}><path d="M160 240V50" stroke={f} strokeWidth="3" />{Array.from({ length: 11 }, (_, k) => <g key={k}><Leaf x={160} y={215 - k * 15} l={40 - k * 2} w={6} a={-62} f={f} glow={0.07} /><Leaf x={160} y={215 - k * 15} l={40 - k * 2} w={6} a={62} f={mix(f, '#0b2a36', 0.1)} glow={0.07} /></g>)}</g>
          : <Leaf key={a} x={160 + a * 0.2} y={242} l={(kind === 'blade' ? 205 : 190) - Math.abs(a) * 0.7} w={kind === 'blade' ? 11 : 27} a={a} f={mix(f, i % 2 ? '#0b2a36' : '#f6e27a', 0.07)} glow={glow} />)}
      </g>
    </svg>
  );
}

/** The far distance: hills, dunes, mountains or light through water. */
export function Land({ kind, c }) {
  if (!kind) return null;
  const d = {
    hills: ['M0 210Q180 90 400 190T800 150T1200 200V400H0Z', 'M0 290Q240 180 520 270T1000 230T1200 280V400H0Z'],
    dunes: ['M0 250Q220 120 430 230Q640 110 860 220Q1040 130 1200 210V400H0Z', 'M0 320Q160 250 380 300Q660 200 900 310Q1060 250 1200 290V400H0Z'],
    peaks: ['M0 260L150 110L260 210L420 50L600 240L760 100L880 200L1030 70L1200 230V400H0Z', 'M0 330Q240 230 480 310T960 280T1200 320V400H0Z'],
    rays: ['M240 0L80 400H260L360 0ZM560 0L500 400H690L660 0ZM880 0L980 400H1140L980 0Z', 'M0 350Q200 310 400 345T800 335T1200 350V400H0Z'],
  }[kind];
  return (
    <svg className={`land land-${kind}`} viewBox="0 0 1200 400" preserveAspectRatio="none" aria-hidden>
      <path d={d[0]} fill={c[0]} opacity={kind === 'rays' ? 0.45 : 1} />
      {kind === 'peaks' && <><clipPath id="peaks"><path d={d[0]} /></clipPath><path clipPath="url(#peaks)" d="M0 0H1200V128L1068 118L1048 140L1028 116L1004 138L980 120L800 138L780 158L758 138L738 156L716 140L470 112L446 136L422 108L396 134L370 108L188 150L168 168L148 148L128 166L108 150L0 160Z" fill="#f4faff" opacity=".75" /></>}
      <path d={d[1]} fill={c[1]} />
    </svg>
  );
}

const AIR = { fireflies: 16, pollen: 14, petals: 18, snow: 34, leaves: 14, bubbles: 18, stars: 30, butterflies: 6 };
const LEAF_TONES = ['#e0702c', '#f0a030', '#b5432f', '#c99a35'];
/** Petals, snow, bubbles, fireflies: whatever floats through this theme. Pure decoration. */
export function Drift({ kind, page }) {
  if (!AIR[kind]) return null;
  return (
    <div className={`air air-${kind} ${page ? 'air-page' : ''}`} aria-hidden>
      {Array.from({ length: AIR[kind] }, (_, i) => {
        const r = (k) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1; // steady scatter: the same on every render
        const s = { left: `${r(1) * 100}%`, '--s': 0.6 + r(2) * 0.8, '--t': `${9 + r(3) * 10}s`, '--w': `${-r(4) * 19}s`, '--x': `${(r(5) - 0.5) * 160}px`, '--y': `${6 + r(6) * 78}%` };
        if (kind === 'butterflies') { const c = ['#f58fb0', '#f3ab2c', '#7aa8e0', '#ffffff'][i % 4]; return <i key={i} style={s}><svg viewBox="0 0 40 30" width="30"><g className="flap"><path d="M19 15C8 -4 -2 4 4 14C-1 24 10 30 19 16Z" fill={c} /></g><g className="flap b"><path d="M21 15C32 -4 42 4 36 14C41 24 30 30 21 16Z" fill={c} /></g><path d="M20 6V24" stroke="#3a2a30" strokeWidth="2.400" strokeLinecap="round" /></svg></i>; }
        if (kind === 'leaves') return <i key={i} style={s}><svg viewBox="0 0 24 34" width="20"><path d="M12 33V4M12 2C2 9 1 20 12 27C23 20 22 9 12 2Z" fill={LEAF_TONES[i % 4]} stroke={mix(LEAF_TONES[i % 4], '#3a1a10', 0.35)} strokeWidth="1.400" /></svg></i>;
        return <i key={i} style={s} />;
      })}
    </div>
  );
}

/** The theme painted very faintly behind the whole sidebar: something hanging from the top, then plants on three rising banks. */
export function SideScene() {
  const { theme } = useApp();
  const t = sceneOf(theme, false), side = t.night.side, h = t.hang || 'vine';
  const faint = (c, k) => mix(c, side, k), acc = t.foot.slice(2).map((c) => faint(c, 0.66));
  const banks = [
    { y: 30, k: 0.84, clump: 0, at: { right: -120, width: 330 }, d: 'M0 34Q70 4 150 22T300 10V400H0Z' },
    { y: 53, k: 0.8, clump: 1, at: { left: -130, width: 340 }, d: 'M0 12Q90 2 170 26T300 22V400H0Z' },
    { y: 76, k: 0.76, clump: 3, at: { right: -100, width: 330 }, d: 'M0 30Q80 8 160 20T300 6V400H0Z' },
  ];
  return (
    <div className="side-scene" aria-hidden>
      <Hang kind={h === 'mixed' ? 'lights' : h} f={faint(t.vines[0], 0.6)} n={7} bloom={faint(t.bloom, 0.6)} style={{ right: -14, width: 118 }} />
      {banks.map((b, i) => (
        <div key={i} className="side-bank" style={{ top: `${b.y}%` }}>
          <Clump f={faint(t.leaves[b.clump], b.k - 0.06)} kind={t.clumps[b.clump]} accents={acc} style={b.at} />
          <svg viewBox="0 0 300 400" preserveAspectRatio="none"><path d={b.d} fill={faint(t.leaves[b.clump], b.k + 0.08)} /></svg>
        </div>
      ))}
    </div>
  );
}

/** The theme's whole scene, by day or night. Sits behind a row of pots. */
export function Backdrop({ day = true, still }) {
  const { theme } = useApp();
  const t = sceneOf(theme, day), c = t.back, h = t.hang || 'vine';
  const acc = t.foot.slice(2).map((x) => mix(x, t.base, day ? 0.32 : 0.42));
  const hang = (i) => (h === 'mixed' ? (i % 2 ? 'lights' : 'vine') : h);
  return (
    <div className="backdrop" aria-hidden>
      {day && t.panes && <svg className="panes" viewBox="0 0 1200 460" preserveAspectRatio="none"><path d="M0 120L300 0M300 120L600 0M600 120L900 0M900 120L1200 0M0 120H1200M0 290H1200M100 120V460M300 120V460M500 120V460M700 120V460M900 120V460M1100 120V460" /></svg>}
      <Land kind={t.land} c={t.far} />
      <Clump f={c[0]} kind={t.clumps[0]} accents={acc} style={{ left: '-7%', width: 430 }} />
      <Clump f={c[1]} kind={t.clumps[1]} accents={acc} style={{ left: '24%', width: 350 }} />
      <Clump f={c[2]} kind={t.clumps[2]} accents={acc} style={{ left: '46%', width: 360 }} />
      <Clump f={c[3]} kind={t.clumps[3]} accents={acc} style={{ right: '-6%', width: 470 }} />
      <Hang kind={hang(0)} f={t.vine[0]} n={5} bloom={t.bloom} style={{ left: '40%', width: 112 }} className="v1" />
      <Hang kind={hang(1)} f={t.vine[1]} n={h === 'vine' ? 7 : 5} l={30} w={7} bloom={h === 'vine' ? undefined : t.bloom} style={{ left: '50%', width: 92 }} className="v2" />
      <Hang kind={hang(2)} f={t.vine[2]} n={4} l={32} w={7} bloom={h === 'vine' ? undefined : t.bloom} style={{ left: '70%', width: 84 }} className="v3" />
      <Hang kind={hang(3)} f={t.vine[3]} n={4} bloom={t.bloom} style={{ right: '13%', width: 112 }} className="v4" />
      {/* Butterflies and fireflies stay in when it rains. */}
      {!(still && ['butterflies', 'fireflies', 'pollen', 'stars'].includes(t.drift)) && <Drift kind={t.drift} />}
    </div>
  );
}

/** What hangs along the top edge of pages that have no scene of their own. */
export const PageVines = () => {
  const { theme } = useApp();
  const t = footOf(theme), h = t.hang || 'vine', k = (i) => (h === 'mixed' ? (i % 2 ? 'lights' : 'vine') : h);
  return (
    <div className="page-vines" aria-hidden>
      <Hang kind={k(0)} f={t.vines[0]} n={4} bloom={t.bloom} style={{ right: '36%', width: 108 }} />
      <Hang kind={k(1)} f={t.vines[1]} n={h === 'vine' ? 5 : 4} l={30} w={7} bloom={h === 'vine' ? undefined : t.bloom} className="v2" style={{ right: '30%', width: 86 }} />
      <Hang kind={k(2)} f={t.vines[2]} n={3} l={32} w={7} bloom={h === 'vine' ? undefined : t.bloom} style={{ right: '24%', width: 80 }} />
    </div>
  );
};

/** The bank of plants along the bottom of every page. `night` keeps the dark version on the dark pages of light themes. */
export const JungleFoot = ({ night }) => {
  const { theme } = useApp();
  const t = footOf(theme, night), [a, b, c] = t.clumps, acc = t.foot.slice(2);
  return (
    <div className="jungle-foot" aria-hidden>
      <Land kind={t.land === 'rays' ? null : t.land} c={t.far} />
      <Clump f={t.foot[0]} kind={a} accents={acc} glow={0.14} style={{ left: '-5%', width: 400 }} />
      <Clump f={t.foot[1]} kind={b} accents={acc} style={{ left: '22%', width: 300 }} />
      <Clump f={t.foot[2]} kind={c === 'blooms' || c === 'pine' ? 'blade' : c} accents={acc} glow={0.2} style={{ left: '42%', width: 260 }} />
      <Clump f={t.foot[3]} kind={a === 'kelp' ? 'coral' : a === 'pine' ? 'fern' : a} accents={acc} glow={0.16} style={{ left: '58%', width: 300 }} />
      <Clump f={t.foot[4]} kind={t.clumps[3]} accents={acc} glow={0.14} style={{ right: '-4%', width: 420 }} />
    </div>
  );
};

/** Two clumps in the theme's colours, for small dark corners such as the sidebar. */
export const Corner = ({ left, right }) => {
  const { theme } = useApp();
  const t = footOf(theme, true), acc = t.foot.slice(2);
  return <><Clump f={t.foot[0]} kind={t.clumps[0]} accents={acc} glow={0.2} style={left} /><Clump f={t.foot[2]} kind={t.clumps[2] === 'pine' ? 'blade' : t.clumps[2]} accents={acc} glow={0.2} style={right} /></>;
};
