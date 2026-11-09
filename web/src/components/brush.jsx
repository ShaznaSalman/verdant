// Verdant's own drawings, in a gouache style: two-tone leaves with brushed veins, speckled paint, hand-patterned pots.
// Every plant grows up from (60, 160); PlantArt then stands it in a painted pot.
export const G = { deep: '#1f6152', leaf: '#4b8b3f', lime: '#a6b934', pale: '#d8d964' };
export const C = { chilli: '#d8402a', pink: '#e0567a', gold: '#f3ab2c', orange: '#ec7433', plum: '#74305f', white: '#fff4e0', soil: '#5c3a33' };

export const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };

/** A painted leaf growing from (x, y) at an angle (0 = straight up): a lit half, a midrib and brushed veins. */
export const Leaf = ({ x = 60, y = 160, l = 40, w = 12, a = 0, f = G.leaf, rib, bend, glow = 0.34 }) => {
  const W = w * 1.14, b = bend ?? Math.max(-1, Math.min(1, a / 80)) * l * 0.2;
  const right = `C${W * 1.1} ${-l * 0.18} ${W * 1.2 + b * 0.3} ${-l * 0.68} ${b} ${-l}`;
  const lit = mix(f, '#f6e27a', glow), vein = rib || mix(f, '#fff0a8', glow * 1.75);
  const n = l < 26 ? 0 : l < 48 ? 3 : 5;
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={`M0 0${right}C${b * 0.3 - W * 1.2} ${-l * 0.72} ${-W * 1.1} ${-l * 0.22} 0 0Z`} fill={f} />
      <path d={`M0 0${right}Q${b * 0.12} ${-l * 0.5} 0 0Z`} fill={lit} />
      {l > 17 && <path d={`M0 0Q${b * 0.12} ${-l * 0.5} ${b * 0.9} ${-l * 0.92}`} stroke={vein} strokeWidth={l > 48 ? 1.7 : 1.1} fill="none" strokeLinecap="round" />}
      {n > 0 && <path d={Array.from({ length: n }, (_, i) => { const k = 0.2 + (i * 0.58) / n, cx = b * k * k, r = W * 0.66 * Math.sin(Math.PI * (k * 0.86 + 0.1)), yy = -l * k; return `M${cx} ${yy}l${r} ${-r * 0.75}M${cx} ${yy - 2}l${-r} ${-r * 0.75}`; }).join('')} stroke={vein} strokeWidth="1" fill="none" strokeLinecap="round" opacity=".75" />}
    </g>
  );
};
export const Stem = ({ d, w = 4, f = G.deep }) => <><path d={d} stroke={f} strokeWidth={w} fill="none" strokeLinecap="round" />{w > 2.8 && <path d={d} stroke={mix(f, '#f6e27a', 0.4)} strokeWidth={w * 0.28} fill="none" strokeLinecap="round" />}</>;
export const Petals = ({ x, y, n = 8, r = 15, w = 6, f = C.pink, eye = C.gold, er = 6 }) => (
  <g>{Array.from({ length: n }, (_, i) => <Leaf key={i} x={x} y={y} l={r} w={w} a={(360 / n) * i} f={f} />)}<circle cx={x} cy={y} r={er} fill={eye} /></g>
);
export const pairs = (from, to, n, fn) => Array.from({ length: n }, (_, i) => fn(from + ((to - from) * i) / Math.max(1, n - 1), i));

/** A bushy plant on a main stem; `fruit` hangs from it. */
export const Bush = ({ top = 46, leaf = G.leaf, fruit }) => (
  <>
    <Stem d={`M60 160V${top + 12}`} w={5} />
    {pairs(138, top + 14, 5, (y, i) => <g key={i}><Leaf y={y} l={46 - i * 5} w={13} a={-68 + i * 7} f={i % 2 ? G.deep : leaf} /><Leaf y={y - 5} l={46 - i * 5} w={13} a={68 - i * 7} f={i % 2 ? leaf : G.deep} /></g>)}
    <Leaf y={top + 16} l={28} w={10} f={G.lime} />
    {fruit}
  </>
);
export const Round = ({ x, y, r = 9, f, cap = G.lime }) => <g><circle cx={x} cy={y} r={r} fill={f} /><path d={`M${x - r * 0.6} ${y + r * 0.1}a${r * 0.65} ${r * 0.65} 0 0 0 ${r * 0.5} ${r * 0.52}`} stroke={mix(f, '#fff0c0', 0.6)} strokeWidth="1.8" strokeLinecap="round" fill="none" /><path d={`M${x - r * 0.6} ${y - r * 0.8}L${x} ${y - r * 0.35}L${x + r * 0.6} ${y - r * 0.8}L${x} ${y - r * 1.25}Z`} fill={cap} /></g>;
export const Long = ({ x, y, l = 26, w = 6, f, a = 0, cap = G.lime }) => <g transform={`translate(${x} ${y}) rotate(${a})`}><path d={`M${-w} 0C${-w} ${l * 0.7} ${-w * 0.3} ${l} 0 ${l}C${w * 0.3} ${l} ${w} ${l * 0.7} ${w} 0Z`} fill={f} /><path d={`M${-w * 0.45} 4V${l * 0.55}`} stroke={mix(f, '#fff0c0', 0.55)} strokeWidth="1.6" strokeLinecap="round" /><path d={`M${-w - 1} 1L0 -6L${w + 1} 1Z`} fill={cap} /></g>;

export const Tree = ({ a = G.leaf, b = G.deep, fruit }) => (
  <>
    <path d="M54 160L57 92H63L66 160Z" fill={C.soil} /><Stem d="M60 112L42 88M60 104L80 82" w={5} f={C.soil} />
    <circle cx="36" cy="72" r="25" fill={b} /><circle cx="86" cy="68" r="25" fill={b} /><circle cx="60" cy="46" r="32" fill={a} /><circle cx="58" cy="76" r="23" fill={a} />
    {[[34, 30], [58, 16], [84, 34], [24, 62], [48, 50], [74, 56], [98, 62], [36, 88], [62, 82], [88, 86]].map(([x, y], i) => <g key={i}><Leaf x={x} y={y + 10} l={23} w={6} a={-40 + i * 9} f={i % 3 ? mix(a, '#f6e27a', 0.12) : b} /><Leaf x={x + 6} y={y + 12} l={20} w={6} a={38 - i * 5} f={i % 2 ? G.lime : b} /></g>)}
    {fruit}
  </>
);
export const dots = (f, r = 6) => [[40, 62], [62, 40], [82, 62], [58, 82], [92, 80], [34, 84]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={r} fill={f} />);

