// Draws any plant record in its own painted pot. The brushes are in brush.jsx, the wider plant library in plantLibrary.jsx.
import { useId } from 'react';
import { G, C, mix, Leaf, Stem, Petals, pairs, Bush, Round, Long, Tree, dots } from './brush.jsx';
import { MORE, MORE_KINDS, FAMILY } from './plantLibrary.jsx';

export { Leaf, mix };

const DRAW = {
  tomato: () => <><path d="M80 160V30" stroke="#c98f4e" strokeWidth="4" strokeLinecap="round" /><Bush top={42} fruit={<><Round x={38} y={122} r={11} f={C.chilli} /><Round x={84} y={108} r={10} f={C.chilli} /><Round x={46} y={86} r={8} f={C.orange} /><Round x={78} y={74} r={7} f={C.gold} /></>} /></>,
  chilli: () => <Bush top={56} fruit={<><Long x={36} y={112} f={C.chilli} a={10} /><Long x={84} y={108} f={C.chilli} a={-8} /><Long x={50} y={88} l={20} w={5} f={C.gold} /><Long x={74} y={82} l={20} w={5} f={C.chilli} /></>} />,
  eggplant: () => <Bush top={56} fruit={<><Long x={38} y={108} l={38} w={11} f={C.plum} a={6} /><Long x={84} y={102} l={32} w={10} f={C.plum} a={-6} /></>} />,
  bean: () => <><path d="M60 160V16" stroke="#c98f4e" strokeWidth="4" /><Stem d="M60 160C30 140 92 124 58 104S88 72 58 54S74 30 60 22" w={4} />{pairs(140, 32, 6, (y, i) => <Leaf key={i} y={y} l={28} w={12} a={i % 2 ? -62 : 62} f={i % 2 ? G.leaf : G.deep} />)}<Long x={40} y={102} l={32} w={4} f={G.lime} cap={G.deep} /><Long x={80} y={80} l={32} w={4} f={G.lime} cap={G.deep} /><Long x={46} y={60} l={26} w={4} f={G.lime} cap={G.deep} /></>,
  squash: () => <><Stem d="M18 154C40 120 80 130 104 150" />{[[24, 146, -30], [60, 136, 4], [94, 142, 34]].map(([x, y, a]) => <g key={x}><Leaf x={x} y={y} l={44} w={24} a={a} f={G.leaf} rib={G.lime} /></g>)}<ellipse cx="62" cy="144" rx="28" ry="18" fill={C.orange} /><ellipse cx="62" cy="144" rx="12" ry="18" fill={C.gold} /><path d="M62 127l4-9" stroke={G.deep} strokeWidth="5" strokeLinecap="round" /></>,
  root: (o = {}) => <>{[-40, -21, -5, 12, 27, 44].map((a, i) => <g key={a} transform={`rotate(${a} 60 136)`}><Stem d={`M60 136V${58 + (i % 2) * 12}`} w={3} />{pairs(112, 64 + (i % 2) * 12, 5, (y, k) => <g key={k}><Leaf y={y} l={19 - k * 2} w={4.5} a={-46} f={i % 2 ? G.leaf : G.deep} /><Leaf y={y} l={19 - k * 2} w={4.5} a={46} f={i % 2 ? G.leaf : G.deep} /></g>)}</g>)}<path d="M40 138Q42 130 60 130T80 138L74 160H46Z" fill={o.f || '#ee5a14'} /><path d="M46 143h12M60 150h13" stroke="#fff" opacity=".45" strokeWidth="2.6" strokeLinecap="round" /></>,
  bulb: () => <><path d="M42 160c-6-16 8-24 18-30 10 6 24 14 18 30Z" fill="#fff3d6" /><path d="M60 130v30M50 140v20M70 140v20" stroke="#e8c98a" strokeWidth="2" />{[-24, -10, 4, 18].map((a, i) => <Leaf key={a} y={136} l={86 - i * 5} w={5} a={a} f={i % 2 ? G.leaf : G.deep} />)}</>,
  leafy: () => <>{[-74, -50, -26, 0, 26, 50, 74].map((a, i) => <Leaf key={a} y={158} l={62} w={22} a={a} f={i % 2 ? G.leaf : G.deep} />)}{[-44, -16, 16, 44].map((a) => <Leaf key={a} y={158} l={46} w={18} a={a} f={G.lime} rib={G.pale} />)}<Leaf y={158} l={32} w={14} f={G.pale} /></>,
  basil: () => <><Stem d="M60 160V56M60 140C48 130 40 118 38 92M60 140C72 130 82 118 84 88" />{[[60, 112], [60, 84], [38, 112], [38, 92], [84, 110], [84, 88]].map(([x, y], i) => <g key={i}><Leaf x={x} y={y} l={33} w={14} a={-72} f={i % 2 ? G.leaf : G.deep} /><Leaf x={x} y={y} l={33} w={14} a={72} f={i % 2 ? G.leaf : G.deep} /></g>)}{[[60, 66], [38, 96], [84, 92]].map(([x, y]) => <g key={x}><Leaf x={x} y={y} l={31} w={13} a={-30} f={G.lime} /><Leaf x={x} y={y} l={31} w={13} a={30} f={G.lime} /></g>)}</>,
  sprig: (o) => <>{[-26, -12, 0, 13, 27].map((a, i) => <g key={a} transform={`rotate(${a} 60 160)`}><Stem d={`M60 160V${66 - (i % 2) * 12}`} w={3} />{pairs(146, 80, 7, (y, k) => <g key={k}><Leaf y={y} l={13} w={3.4} a={-55} f={i % 2 ? G.leaf : G.deep} /><Leaf y={y} l={13} w={3.4} a={55} f={i % 2 ? G.leaf : G.deep} /></g>)}{o?.bloom && pairs(78, 48, 5, (y, k) => <ellipse key={k} cx="60" cy={y - (i % 2) * 10} rx={6 - k * 0.6} ry="4.4" fill={k % 2 ? '#8e62d9' : C.plum} />)}</g>)}</>,
  grass: () => <>{[-40, -28, -17, -7, 4, 14, 25, 37].map((a, i) => <path key={a} d={`M${56 + i} 160Q${60 + a * 0.3} 90 ${60 + a * 1.35} ${42 + Math.abs(a) * 0.9}Q${66 + a * 0.3} 100 ${62 + i} 160Z`} fill={[G.deep, G.leaf, G.lime][i % 3]} />)}</>,
  strawberry: () => <>{[-64, -36, -8, 20, 48, 70].map((a, i) => <g key={a}><Leaf y={158} l={58} w={16} a={a} f={i % 2 ? G.leaf : G.deep} rib={G.lime} /></g>)}{[[34, 128], [88, 130], [60, 138]].map(([x, y]) => <g key={x}><path d={`M${x - 12} ${y}q12 -8 24 0q-1 16 -12 24q-11 -8 -12 -24Z`} fill={C.pink} /><path d={`M${x - 11} ${y}l5.500 5l5.500 -5l5.500 5l5.500 -5l-11 -7Z`} fill={G.lime} /><path d={`M${x - 4} ${y + 9}v2M${x + 4} ${y + 9}v2M${x} ${y + 15}v2`} stroke={C.gold} strokeWidth="2" /></g>)}<Petals x={74} y={98} n={5} r={10} w={6} f={C.white} er={4} /></>,
  berry: () => <Bush top={50} fruit={[[38, 120], [44, 128], [34, 130], [82, 106], [90, 112], [80, 116], [56, 80], [64, 84]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill="#4d4fc9" />)} />,
  tree: () => <Tree />,
  citrus: () => <Tree fruit={dots(C.gold, 7)} />,
  mango: () => <Tree b="#1b7a45" fruit={dots(C.orange, 7)} />,
  fig: () => <Tree fruit={dots('#8a3fb0', 6)} />,
  palm: () => <><path d="M52 160C56 120 54 92 58 62H64C66 92 66 122 70 160Z" fill="#9fb84a" /><path d="M54 130h13M56 104h9" stroke={G.deep} strokeWidth="3" />{[-104, -66, -30, 8, 44, 76, 110].map((a, i) => <Leaf key={a} x={61} y={66} l={62} w={15} a={a} f={i % 2 ? G.leaf : G.deep} rib={G.lime} />)}<path d="M66 72q14 4 10 22q-10 -2 -14 -18Z" fill={C.gold} /></>,
  vine: () => <><path d="M24 160V48M96 160V48M18 58H102M22 100H98" stroke="#c98f4e" strokeWidth="4" strokeLinecap="round" /><Stem d="M58 160C40 130 84 116 50 92S76 62 34 52M50 92C76 88 84 70 92 52" />{[[46, 134, -60], [74, 122, 60], [44, 96, -70], [72, 84, 50], [36, 58, -20], [90, 58, 30], [62, 60, 0]].map(([x, y, a], i) => <Leaf key={i} x={x} y={y} l={28} w={15} a={a} f={i % 2 ? G.leaf : G.deep} />)}{[[70, 100], [78, 100], [74, 107], [32, 74], [40, 74], [36, 81]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill={C.plum} />)}</>,
  sunflower: () => <><Stem d="M60 160V60" w={6} /><Leaf y={130} l={38} w={14} a={-62} /><Leaf y={116} l={38} w={14} a={62} f={G.deep} /><Petals x={60} y={46} n={14} r={38} w={8} f={C.gold} eye={C.soil} er={15} /><circle cx="60" cy="46" r="8" fill="#3f1f1c" /></>,
  daisy: (o = {}) => <><Stem d="M60 160C58 130 60 110 60 74M60 150C44 130 34 118 32 100M60 146C76 128 86 112 90 92" /><Leaf y={146} l={30} w={9} a={-70} /><Leaf y={140} l={30} w={9} a={66} f={G.deep} /><Petals x={60} y={58} n={o.n || 10} r={27} w={8} f={o.f || C.pink} er={9} eye={o.eye || C.gold} /><Petals x={32} y={92} n={o.n || 10} r={18} w={6} f={o.g || '#ff86ae'} eye={o.eye || C.gold} er={6} /><Petals x={91} y={84} n={o.n || 10} r={20} w={6} f={o.f || C.pink} eye={o.eye || C.gold} er={7} /></>,
  rose: (o = {}) => <><Stem d="M60 160V70M60 136C46 124 38 112 36 98M60 126C74 116 82 104 86 90" />{[[60, 120, -60], [60, 108, 60], [44, 118, -80], [78, 110, 80]].map(([x, y, a], i) => <Leaf key={i} x={x} y={y} l={24} w={10} a={a} f={i % 2 ? G.leaf : G.deep} />)}{[[60, 54, 21], [34, 88, 14], [88, 80, 15]].map(([x, y, r]) => <g key={x}><circle cx={x} cy={y} r={r} fill={o.f || C.chilli} /><circle cx={x + r * 0.18} cy={y - r * 0.12} r={r * 0.66} fill={o.g || '#ff6a6a'} /><circle cx={x} cy={y} r={r * 0.36} fill={o.f || C.chilli} /></g>)}</>,
  tulip: () => <>{[-42, -14, 16, 40].map((a, i) => <Leaf key={a} y={160} l={64} w={9} a={a} f={i % 2 ? G.leaf : G.deep} />)}<Stem d="M60 160V66M60 160C50 130 38 116 34 92M60 160C72 130 84 116 88 84" />{[[60, 66, C.pink], [34, 92, C.gold], [88, 86, C.chilli]].map(([x, y, f]) => <path key={x} d={`M${x - 13} ${y - 26}l6.500 8l6.500 -12l6.500 12l6.500 -8q4 30 -13 30q-17 0 -13 -30Z`} fill={f} />)}</>,
  hibiscus: () => <Bush top={48} fruit={<><Petals x={40} y={92} n={5} r={25} w={14} f={C.pink} eye="#9c1048" er={6} /><Petals x={82} y={68} n={5} r={23} w={13} f={C.pink} eye="#9c1048" er={5} /><Petals x={84} y={122} n={5} r={19} w={11} f="#ff86ae" eye="#9c1048" er={4} /><path d="M40 92l10 -13M82 68l9 -12" stroke={C.gold} strokeWidth="4" strokeLinecap="round" /></>} />,
  monstera: () => <><Stem d="M60 160C56 130 40 116 30 92M60 160C62 120 62 92 62 66M60 160C68 134 82 122 92 100" />{[[28, 98, -36, 0.8, G.deep], [94, 104, 36, 0.76, G.leaf], [62, 78, 2, 1.06, G.leaf]].map(([x, y, a, s, f]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    {[-112, -84, -56, -30, 112, 84, 56, 30].map((q, i) => <Leaf key={q} x={0} y={-10 - (i % 4) * 8} l={34 - (i % 4) * 2} w={7.5} a={q} f={f} />)}<Leaf x={0} y={-22} l={36} w={10} f={f} /><path d="M0 0V-50" stroke={G.pale} strokeWidth="2.4" /></g>)}</>,
  blade: () => <>{[[-22, 84], [20, 92], [-9, 112], [9, 104], [0, 78]].map(([a, l], i) => <g key={i}><Leaf x={60 + a * 0.5} y={160} l={l} w={10} a={a * 0.8} f={C.gold} /><Leaf x={60 + a * 0.5} y={160} l={l - 5} w={7} a={a * 0.8} f={i % 2 ? G.leaf : G.deep} /></g>)}</>,
  fern: () => <>{[-66, -38, -12, 14, 40, 68].map((a, i) => <g key={a} transform={`rotate(${a} 60 160)`}><Stem d="M60 160V72" w={2.6} />{pairs(146, 78, 8, (y, k) => <g key={k}><Leaf y={y} l={18 - k} w={4} a={-72} f={i % 2 ? G.leaf : G.deep} /><Leaf y={y} l={18 - k} w={4} a={72} f={i % 2 ? G.leaf : G.deep} /></g>)}</g>)}</>,
  leafpot: () => <>{[[-66, 78, G.deep], [64, 82, G.leaf], [-40, 104, G.lime], [42, 108, G.deep], [-15, 126, G.leaf], [18, 130, G.lime], [2, 92, G.leaf]].map(([a, l, f]) => <Leaf key={a} l={l} w={17} a={a} f={f} />)}</>,
  prayer: () => <>{[[-70, 76, C.plum], [68, 78, '#4a2350'], [-44, 100, '#8d3a6c'], [44, 98, C.plum], [-18, 118, C.plum], [20, 122, '#a8467a'], [0, 86, '#4a2350']].map(([a, l, f]) => <Leaf key={a} l={l} w={15} a={a} f={f} rib="#f3a0b4" />)}</>,
  cactus: () => <><rect x="44" y="50" width="32" height="112" rx="16" fill={G.deep} /><path d="M46 122H34a12 12 0 0 1 -12 -12V96M74 106h12a12 12 0 0 0 12 -12V78" stroke={G.deep} strokeWidth="17" strokeLinecap="round" fill="none" /><path d="M66 58v100" stroke={G.leaf} strokeWidth="12" strokeLinecap="round" /><path d="M52 64v90M61 58v98M70 64v90M22 98v10M98 82v12" stroke={G.pale} strokeWidth="2.2" strokeDasharray="2 7" strokeLinecap="round" /><Petals x={60} y={48} n={7} r={15} w={6} f={C.pink} er={4} /></>,
  rosette: () => <>{[-80, -58, -36, -14, 10, 32, 55, 78].map((a, i) => <Leaf key={a} y={156} l={72 - Math.abs(a) * 0.22} w={10} a={a} f={i % 2 ? '#5f9f8c' : '#2c7468'} rib="#f2b9a4" />)}{[-40, -13, 14, 40].map((a) => <Leaf key={a} y={158} l={50} w={10} a={a} f="#a9c9a4" rib="#f2b9a4" />)}</>,
  sprout: () => <><Stem d="M60 160C58 140 60 124 60 104" w={5} /><Leaf y={108} l={44} w={17} a={-52} f={G.lime} rib={G.leaf} /><Leaf y={108} l={44} w={17} a={52} f={G.leaf} rib={G.lime} /></>,
};

// ---- hanging plants: a pot on a hook, with vines spilling over the rim ----
const HeartLeaf = ({ x, y, a = 0, s = 1, f = G.leaf, splash = G.pale }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}>
    <path d="M0 0C-4 -6 -13 -5 -12 4C-11 13 -4 18 1 24C5 18 11 12 12 4C13 -5 4 -6 0 0Z" fill={f} />
    <path d="M0 0C4 -6 13 -5 12 4C11 12 5 18 1 24Q-1 12 0 0Z" fill={mix(f, '#f6e27a', 0.34)} />
    <path d="M3 5Q9 4 8 9Q5 13 3 15ZM-4 4Q-8 6 -6 11Z" fill={splash} opacity=".85" />
    <path d="M0 0Q-1 12 1 21" stroke={mix(f, '#fff0a8', 0.6)} strokeWidth="1.3" fill="none" strokeLinecap="round" />
  </g>
);
// Each strand: [where it leaves the rim, how far it swings out, how long it hangs]. The rim is at y = 64.
const STRANDS = [[52, -20, 72], [58, -9, 114], [95, 8, 94], [101, 21, 64]];
const along = ([x, dx, len], k) => [x + dx * Math.sin((k * Math.PI) / 2), 63 + len * k - 9 * Math.sin(Math.PI * Math.min(1, k * 2.4)) * (1 - k)];
const strandPath = (s) => `M${Array.from({ length: 13 }, (_, i) => along(s, i / 12).map((v) => v.toFixed(1)).join(' ')).join('L')}`;

const HANG = {
  trail: (o = {}) => {
    const tones = o.tones || [G.leaf, G.deep, '#7fa636'];
    return {
      back: <>{[-62, -34, -8, 20, 48, 68].map((a, i) => <HeartLeaf key={a} x={76 + a * 0.2} y={62} a={a + 180} s={1.02} f={tones[i % 3]} splash={o.splash} />)}</>,
      front: STRANDS.map((s, i) => {
        const n = Math.round(s[2] / 13);
        return <g key={i}><path d={strandPath(s)} stroke={o.stem || G.deep} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          {Array.from({ length: n }, (_, j) => { const k = (j + 0.5) / n, [x, y] = along(s, k); return <HeartLeaf key={j} x={x} y={y} a={(j + i) % 2 ? 42 : -42} s={0.76 - k * 0.22} f={tones[(i + j) % 3]} splash={o.splash} />; })}
          {o.bloom && [0.3, 0.62, 0.95].map((k) => { const [x, y] = along(s, k + i * 0.015); return <g key={k} transform={`translate(${x + (i % 2 ? 5 : -5)} ${y})`}><path d="M-3.500 0C-5 8 -5 13 -7 18L0 15L7 18C5 13 5 8 3.500 0Z" fill={o.bloom} /><path d="M0 14V23" stroke={C.plum} strokeWidth="2" strokeLinecap="round" /></g>; })}
          <HeartLeaf x={along(s, 1)[0]} y={along(s, 1)[1]} s={0.5} f={G.lime} splash={o.splash} /></g>;
      }),
    };
  },
  pearls: () => ({
    back: <>{[58, 66, 74, 82, 90, 96].map((x, i) => <circle key={x} cx={x} cy={60 - (i % 2) * 4} r="6" fill={i % 2 ? G.leaf : G.lime} />)}</>,
    front: [...STRANDS, [55, -15, 94], [62, -4, 88], [90, 3, 112], [98, 15, 80]].map((s, i) => {
      const n = Math.round(s[2] / 8);
      return <g key={i}><path d={strandPath(s)} stroke={G.deep} strokeWidth="1.4" fill="none" />{Array.from({ length: n + 1 }, (_, j) => { const [x, y] = along(s, j / n), f = [G.leaf, G.lime, '#6fa35a'][(i + j) % 3]; return <g key={j}><circle cx={x + (j % 2 ? 2 : -2)} cy={y} r={4.5 - (j / n) * 1.4} fill={f} /><circle cx={x + (j % 2 ? 1 : -3)} cy={y - 1.4} r="1.1" fill="#f3f0b8" /></g>; })}</g>;
    }),
  }),
  spider: () => {
    const blade = (x, dx, top, end, i) => { const tip = `${x + dx} ${end}`, c = x + dx * 0.72; return <g key={`${dx}${end}`}><path d={`M${x - 3} 66Q${c - 3} ${top} ${tip}Q${c + 3} ${top + 11} ${x + 3} 66Z`} fill={i % 2 ? G.leaf : G.deep} /><path d={`M${x} 64Q${c} ${top + 5} ${x + dx * 0.95} ${end - 5}`} stroke={G.pale} strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>; };
    const pup = (x, y) => <g key={x}>{[-100, -60, -25, 25, 60, 100].map((a, i) => <Leaf key={a} x={x} y={y} l={18} w={3.4} a={a + 180} f={i % 2 ? G.leaf : G.lime} />)}<circle cx={x} cy={y} r="2.6" fill={C.white} /></g>;
    return {
      back: <>{[[-30, 22, 44], [-14, 18, 30], [14, 18, 28], [32, 22, 42]].map(([dx, t, e], i) => blade(76, dx, t, e, i))}</>,
      front: <><path d="M60 64Q40 70 44 146M92 64Q114 72 108 128" stroke={G.lime} strokeWidth="1.8" fill="none" />{[[-50, 30, 104], [-38, 40, 120], [-20, 50, 108], [20, 50, 112], [40, 38, 118], [52, 30, 98]].map(([dx, t, e], i) => blade(76 + dx * 0.2, dx, t, e, i))}{pup(44, 148)}{pup(108, 130)}</>,
    };
  },
};
/** The garden hook a hanging pot swings from. */
const Hook = () => (
  <>
    <path d="M20 188V34Q20 8 48 8Q76 8 76 22" stroke="#c98f4e" strokeWidth="4.4" fill="none" strokeLinecap="round" />
    <path d="M20 52Q22 34 40 31Q48 30 46 24" stroke="#c98f4e" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <path d="M8 187H34" stroke="#8f5f35" strokeWidth="4.4" strokeLinecap="round" />
    <path d="M76 21L52 66M76 21L100 66M76 21V64" stroke="#f0d6a4" strokeWidth="1.8" fill="none" strokeLinecap="round" />
  </>
);

// First match wins, so put the specific names before the general ones.
const KINDS = [
  [/pothos|epipremnum|scindapsus/, 'trail'], [/heart-?leaf philodendron|philodendron hederaceum|\bhoya\b/, 'trail', { splash: G.lime }], [/\bivy\b(?! geranium)|\bhedera\b/, 'trail', { tones: [G.deep, '#2c7468', G.leaf], splash: '#cfe0b0' }],
  [/tradescantia|wandering (dude|jew)|inch plant/, 'trail', { tones: [C.plum, '#8d3a6c', '#4f7f6a'], splash: '#d9a9c4', stem: C.plum }],
  [/string of|senecio rowley|curio rowley|ceropegia|burro|donkey.?s? tail|sedum morgan/, 'pearls'], [/spider plant|chlorophytum/, 'spider'],
  [/tomato|lycopersicum/, 'tomato'], [/chil|pepper|capsicum/, 'chilli'], [/eggplant|brinjal|aubergine|melongena/, 'eggplant'],
  [/bean|pea\b|peas|pisum|phaseol|okra|abelmosch|cucumb|cucumis/, 'bean'], [/pumpkin|squash|courgette|zucchini|cucurbita|melon/, 'squash'],
  [/beet|chard|\bbeta\b/, 'root', { f: '#a01c58' }], [/radish|raphanus|turnip/, 'root', { f: C.pink }], [/potato|tuberosum/, 'root', { f: '#a8703c' }], [/carrot|daucus/, 'root'], [/onion|garlic|chive|leek|allium/, 'bulb'],
  [/lettuce|lactuca|spinach|spinacia|cabbage|broccoli|cauliflower|kale|brassica|chard|\bbeta\b/, 'leafy'],
  [/lavender|lavandula/, 'sprig', { bloom: true }], [/rosemary|rosmarinus|thyme|thymus|dill/, 'sprig'], [/lemongrass|cymbopogon|bamboo/, 'grass'],
  [/basil|ocimum|mint|mentha|sage|salvia|oregano|coriand|parsley|petroselinum/, 'basil'],
  [/strawberr|fragaria/, 'strawberry'], [/blueberr|vaccinium|raspberr|blackberr|rubus/, 'berry'], [/banana|\bmusa\b|palm|papaya|carica papaya/, 'palm'],
  [/grape|vitis|passion|passiflora/, 'vine'], [/lemon|lime|orange|citrus/, 'citrus'], [/mango|mangifera|guava|psidium|apple|peach/, 'mango'], [/\bfig\b|ficus carica/, 'fig'],
  [/sunflower|helianthus/, 'sunflower'], [/marigold|tagetes|calendula/, 'daisy', { n: 14, f: '#ff8a1f', g: C.gold, eye: '#d9532c' }],
  [/daisy|zinnia|dahlia|chrysanth|cosmos|aster/, 'daisy', { n: 14 }], [/jasmin|gardenia/, 'daisy', { n: 6, f: C.white, g: C.white }],
  [/hibiscus|petunia|bougainvill|lantana/, 'hibiscus'], [/hydrangea|geranium|pelargonium/, 'rose', { f: '#7a5ad6', g: '#a894f0' }], [/\brosa\b|\brose\b/, 'rose'], [/tulip|daffodil|\blily\b/, 'tulip'],
  [/calathea|goeppertia|maranta|coleus|begonia/, 'prayer'], [/monstera|philodendron/, 'monstera'], [/snake plant|sansevier|trifasciata/, 'blade'], [/fern|nephrolepis|adiantum/, 'fern'],
  [/cact|opuntia|cereus/, 'cactus'], [/aloe|echeveria|haworthi|agave|crassula|jade|sedum|kalanchoe/, 'rosette'],
];
const BY_CATEGORY = { vegetable: 'leafy', fruit: 'mango', herb: 'basil', flower: 'daisy', houseplant: 'leafpot', succulent: 'cactus', tree: 'tree', grass: 'grass', other: 'sprout' };

export function kindOf(plant = {}) {
  const all = [...MORE_KINDS, ...KINDS];
  const find = (...names) => { const n = names.filter(Boolean).join(' ').toLowerCase(); return n && all.find(([re]) => re.test(n)); };
  // The real name decides; a nickname only helps when that says nothing (a tomato called Ivy is still a tomato).
  const hit = find(plant.common_name, plant.name) || find(plant.scientific_name);
  if (hit) return { kind: hit[1], opts: hit[2] };
  const family = FAMILY[String(plant.family || plant.profile?.family || '').toLowerCase()];
  if (family) return { kind: family };
  const nick = find(plant.nickname);
  return nick ? { kind: nick[1], opts: nick[2] } : { kind: BY_CATEGORY[plant.category] || 'sprout' };
}

// ---- pots ----
const SHAPES = [
  { d: 'M50 136H90C88 144 106 148 106 163C106 178 94 188 83 188H57C46 188 34 178 34 163C34 148 52 144 50 136Z', rim: [45, 95] },
  { d: 'M41 138H99L91 184Q90 188 86 188H54Q50 188 49 184Z', rim: [37, 103], deep: 11 },
  { d: 'M43 134H97V180Q97 188 89 188H51Q43 188 43 180Z', rim: [41, 99] },
  { d: 'M34 139H106C106 162 95 177 82 180L86 188H54L58 180C45 177 34 162 34 139Z', rim: [32, 108] },
  { d: 'M47 136H93C96 150 102 160 97 174Q93 188 83 188H57Q47 188 43 174C38 160 44 150 47 136Z', rim: [43, 97] },
];
const GLAZE = [['#d4502f', '#f2a04a', '#ffe3b0'], ['#3d7c9e', '#a5d0d4', '#fff0d2'], ['#1f8583', '#86cdbb', '#f7c66a'], ['#eba52f', '#d4502f', '#2f6f8f'], ['#2a6b74', '#f3e3bd', '#f08a55'], ['#ee9a86', '#fff0e0', '#b5452c'], ['#7c3a63', '#f0a5a0', '#f5c763']];
const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, 70 + (i - (n - 1) / 2) * (74 / n)));
const PATTERNS = [
  (p, q) => <><path d="M30 152H110M30 174H110" stroke={q} strokeWidth="2" />{row(8, (i, x) => <ellipse key={i} cx={x} cy="163" rx="3.4" ry="5.6" fill={p} />)}</>,
  (p, q) => <><path d={`M30 170${row(10, (i) => `l4.5 ${i % 1 || -12}l4.5 12`).join('')}`} stroke={p} strokeWidth="3" fill="none" strokeLinejoin="round" /><path d="M30 150H110M30 178H110" stroke={q} strokeWidth="2.4" />{row(7, (i, x) => <circle key={i} cx={x} cy="181.500" r="1.500" fill={p} />)}</>,
  (p, q) => <>{[0, 45, 90, 135, 180, 225, 270, 315].map((r) => <ellipse key={r} cx="70" cy="155.500" rx="3.600" ry="7.600" fill={q} transform={`rotate(${r} 70 164)`} />)}<circle cx="70" cy="164" r="4" fill={p} /><path d="M36 158q4 -5 9 -3M104 158q-4 -5 -9 -3M38 172q5 4 10 2M102 172q-5 4 -10 2" stroke={q} strokeWidth="2" fill="none" strokeLinecap="round" /></>,
  (p) => <path d="M30 148Q70 153 110 147M30 156Q70 161 110 155M30 164Q70 169 110 163M30 172Q70 177 110 171M30 180Q70 185 110 179" stroke={p} strokeWidth="1.800" fill="none" opacity=".85" />,
  (p, q) => <>{row(5, (i, x) => <g key={i} transform={`translate(${x} 178)`}><path d="M0 2V-20" stroke={p} strokeWidth="1.600" />{[-3, -9, -15].map((y) => <g key={y}><ellipse cx="-3.400" cy={y} rx="3.600" ry="1.700" fill={p} transform={`rotate(32 -3.400 ${y})`} /><ellipse cx="3.400" cy={y} rx="3.600" ry="1.700" fill={p} transform={`rotate(-32 3.400 ${y})`} /></g>)}</g>)}<path d="M30 150H110" stroke={q} strokeWidth="2.600" strokeDasharray="1 6" strokeLinecap="round" /></>,
  (p, q) => <>{[[46, 156], [60, 168], [74, 154], [90, 166], [52, 180], [80, 180], [100, 154], [38, 170]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.600" fill={i % 3 ? p : q} />)}</>,
];
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function Pot({ seed, hang }) {
  const id = useId();
  const h = hash(seed), s = SHAPES[h % 5], [base, p, q] = GLAZE[(h >>> 3) % 7], deep = s.deep || 6;
  return (
    <svg className="pa-pot" viewBox="0 0 140 190">
      <clipPath id={id}><path d={s.d} /></clipPath>
      <g filter="url(#gouache)" transform={hang ? 'translate(25.6 -29.6) scale(.72)' : undefined}>
        <path d={s.d} fill={base} />
        <g clipPath={`url(#${id})`}>
          {PATTERNS[(h >>> 7) % 6](p, q)}
          <path d="M88 130H120V192H76C94 180 98 156 88 130Z" fill="#0b2a36" opacity=".2" />
          <path d="M45 150Q41 164 48 178" stroke="#fff3d6" strokeWidth="2.400" opacity=".6" fill="none" strokeLinecap="round" />
        </g>
        <rect x={s.rim[0]} y="130" width={s.rim[1] - s.rim[0]} height={deep} rx="2.500" fill={mix(base, '#0b2a36', 0.22)} />
        <path d={`M${s.rim[0] + 4} 132.500H${s.rim[1] - 14}`} stroke={p} strokeWidth="1.800" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** Every drawing by name, for previews. */
export const ALL_KINDS = [...new Set([...Object.keys(DRAW), ...Object.keys(HANG), ...Object.keys(MORE)])];

// Plants that live in water stand in a cement bowl, or float when they are put in a pond.
const IN_WATER = new Set(['waterlily', 'lotus', 'snowflake', 'waterhyacinth', 'waterlettuce']);
const WET_FEET = new Set([...IN_WATER, 'papyrus', 'cattail', 'iris']);
const STONES = [['#c9c3b8', '#857e74', '#e6e1d7'], ['#bfb4a2', '#7d7160', '#e2d8c6'], ['#b5b9b4', '#737a75', '#d9ddd6']];
function Bowl({ seed, wet }) {
  const h = hash(seed), [a, lo, hi] = STONES[h % 3], look = (h >>> 4) % 3;
  return (
    <svg className="pa-pot" viewBox="0 0 140 190"><g filter="url(#gouache)">
      <path d="M44 180H96V189H44Z" fill={a} /><path d="M76 180H96V189H76Z" fill={lo} opacity=".5" />
      <path d="M58 160H82L88 181H52Z" fill={a} /><path d="M72 160H82L88 181H74Z" fill={lo} opacity=".5" /><path d="M56 170H84" stroke={hi} strokeWidth="3.400" strokeLinecap="round" />
      <path d="M14 138H126Q122 158 90 164H50Q18 158 14 138Z" fill={a} /><path d="M92 142H126Q122 158 90 164H72Q92 158 92 142Z" fill={lo} opacity=".42" />
      {look === 0 && <path d="M26 152Q70 163 114 152" stroke={hi} strokeWidth="2.600" fill="none" strokeDasharray="1 6" strokeLinecap="round" />}
      {look === 1 && [34, 52, 70, 88, 106].map((x) => <path key={x} d={`M${x - 7} 161Q${x - 8} 151 ${x} 147Q${x + 8} 151 ${x + 7} 161`} transform={`translate(${(70 - x) * 0.14} 0)`} fill="none" stroke={hi} strokeWidth="2.200" strokeLinecap="round" />)}
      {look === 2 && <path d="M24 150Q70 161 116 150M34 157Q70 165 106 157" stroke={hi} strokeWidth="2" fill="none" strokeLinecap="round" />}
      <ellipse cx="70" cy="138" rx="56" ry="11" fill={hi} /><ellipse cx="70" cy="138" rx="49" ry="8.500" fill={wet ? '#2f7f99' : '#5c372b'} />
      {wet && <path d="M30 138Q44 132 62 133" stroke="#a5d0d4" strokeWidth="2" fill="none" strokeLinecap="round" />}
    </g></svg>
  );
}

/** A pot or cement bowl waiting for a plant. */
export const EmptyPot = ({ bowl, seed }) => <span className="plant-art" aria-hidden>{bowl ? <Bowl seed={seed} wet /> : <><Pot seed={seed} /><svg viewBox="0 0 140 190"><ellipse cx="70" cy="131" rx="27" ry="4" fill="#5c372b" /></svg></>}</span>;

/** Draws a plant record (or an explicit `kind`) in its own pot. `droop` wilts it. The same plant always gets the same pot.
 *  `pot` can also be 'bowl' (a cement bowl) or 'water' (it floats, if it is a plant that does). */
export function PlantArt({ plant, kind, droop, sway = true, pot = true, seed, className = '', title }) {
  let k = kind ? { kind } : kindOf(plant);
  if (pot === 'water' && k.kind === 'lily') k = { kind: 'waterlily' }; // "Lily" in a pond means a water lily
  const potSeed = seed || plant?.plant_id || plant?.id || plant?.key || plant?.name || k.kind;
  if (HANG[k.kind]) {
    const { back, front } = HANG[k.kind](k.opts);
    return (
      <span className={`plant-art hanging ${sway ? 'sway' : ''} ${droop ? 'droop' : ''} ${className}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
        <svg className="pa-hook" viewBox="0 0 140 190"><g filter="url(#gouache)"><Hook />{back}</g></svg>
        <Pot seed={potSeed} hang />
        <svg className="pa-trail" viewBox="0 0 140 190"><g filter="url(#gouache)">{front}</g></svg>
      </span>
    );
  }
  const body = (MORE[k.kind] || DRAW[k.kind] || DRAW.sprout)(k.opts);
  const afloat = pot === 'water' && WET_FEET.has(k.kind), bowl = pot === 'bowl' || (!afloat && pot && IN_WATER.has(k.kind));
  const place = afloat ? 'translate(10 6)' : pot ? 'translate(10 -24)' : 'translate(-9 -23) scale(1.32)';
  return (
    <span className={`plant-art ${sway ? 'sway' : ''} ${droop ? 'droop' : ''} ${className}`} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {bowl && <Bowl seed={potSeed} wet={WET_FEET.has(k.kind)} />}
      <svg className="pa-body" viewBox="0 0 140 190"><g filter="url(#gouache)" transform={bowl && IN_WATER.has(k.kind) ? 'translate(10 -13)' : place}>{body}</g></svg>
      {pot && !bowl && !afloat && <Pot seed={potSeed} />}
    </span>
  );
}

const MARKS = {
  vegetable: <><path d="M5 19C6 12 9 8 13 7L17 11C16 15 12 18 5 19Z" fill={C.orange} /><path d="M14 9C13 5 15 3 17 2C17 5 18 6 22 7C21 9 19 11 15 10Z" fill={G.leaf} /></>,
  fruit: <><path d="M4 9Q12 4 20 9Q19 18 12 22Q5 18 4 9Z" fill={C.pink} /><path d="M6 8L12 2L18 8L12 11Z" fill={G.leaf} /></>,
  herb: <><path d="M12 22V6" stroke={G.deep} strokeWidth="2" /><path d="M12 19C5 19 3 15 3 12C8 12 12 14 12 19ZM12 19C19 19 21 15 21 12C16 12 12 14 12 19ZM12 11C8 9 8 5 12 1C16 5 16 9 12 11Z" fill={G.leaf} /></>,
  flower: <>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="12" cy="6" rx="4.200" ry="5.200" fill={C.pink} transform={`rotate(${a} 12 12)`} />)}<circle cx="12" cy="12" r="3.600" fill={C.gold} /></>,
  houseplant: <><path d="M12 14C4 12 4 6 5 3C11 4 12 8 12 14ZM12 14C20 12 20 6 19 3C13 4 12 8 12 14Z" fill={G.leaf} /><path d="M5 14H19L17 23H7Z" fill={'#d4502f'} /></>,
  succulent: <><rect x="8.500" y="2" width="7" height="21" rx="3.500" fill={G.leaf} /><path d="M9 16H6Q4 16 4 14V10M15 13H18Q20 13 20 11V7" stroke={G.leaf} strokeWidth="3.600" strokeLinecap="round" fill="none" /></>,
  tree: <><path d="M10.500 12H13.500V23H10.500Z" fill={C.soil} /><circle cx="12" cy="8.500" r="7.500" fill={G.leaf} /></>,
  grass: <path d="M11 23C10 14 7 9 2 6C9 7 12 12 12 18C12 10 13 5 16 1C16 8 14 12 14 18C15 13 18 10 22 10C17 13 15 17 15 23Z" fill={G.leaf} />,
  other: <><path d="M12 23V12" stroke={G.deep} strokeWidth="2.400" /><path d="M12 13C5 13 3 9 3 5C9 5 12 8 12 13ZM12 11C12 6 15 3 21 3C21 8 18 11 12 11Z" fill={G.leaf} /></>,
};
/** Small category mark for chips, lists and tags. */
export const CatMark = ({ c, size = 18 }) => <svg className="cat-mark" viewBox="0 0 24 24" width={size} height={size} aria-hidden>{MARKS[c] || MARKS.other}</svg>;

/** Fern: a curled fiddlehead with a face. */
export function Fern({ size = 40, wave }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`fern-face ${wave ? 'wave' : ''}`} aria-hidden>
      <path d="M24 62C20 50 12 40 12 27A19 19 0 0 1 50 27A14 14 0 0 1 24 31" fill="none" stroke={G.leaf} strokeWidth="9" strokeLinecap="round" />
      <circle cx="32" cy="27" r="14.500" fill={G.lime} />
      <path d="M20 54C28 46 38 46 46 50C38 58 28 58 20 54ZM17 47C10 44 5 46 2 50C7 54 13 52 17 47Z" fill={G.leaf} />
      <circle cx="27" cy="26" r="2.400" fill="#0f2f38" /><circle cx="37" cy="26" r="2.400" fill="#0f2f38" />
      <path d="M28 32Q32 35.500 36 32" stroke="#0f2f38" strokeWidth="2.200" strokeLinecap="round" fill="none" />
    </svg>
  );
}
