// Safety, care tips and common problems as painted tiles: the verdict first, the detail small, nothing hidden.
import { PawPrint, Hand, Scissors, Shovel, Sprout, CloudSun, ShoppingBasket, Check, TriangleAlert, Ban } from 'lucide-react';

/** Boils a safety sentence down to a verdict. Anything unclear is "careful", never "safe"; the full sentence is always shown too. */
export function verdict(text, who) {
  const t = (text || '').toLowerCase();
  if (!t) return null;
  // Any warning word left after a leading "non-toxic" / "not harmful" rules out "safe".
  const rest = t.replace(/^(non-?toxic|not (known to be )?(toxic|harmful))/, '');
  const danger = /toxic|poison|deadly|fatal/.test(rest);
  const caveat = danger || /\b(but|not|only|avoid|except|unless|although|however|thorns?|spines?|irritat\w*|harmful|unripe|raw|once|small amounts|large amounts|upsets?|check|unknown)\b/.test(rest);
  if (who === 'people') {
    if (/eat only cooked|only when cooked/.test(t)) return ['care', 'Cook it first'];
    if (/\bedible|safe to eat/.test(t) && !/\b(not edible|inedible)\b/.test(t)) {
      if (!caveat) return ['ok', /^edible$/.test(t) ? 'Edible' : 'Partly edible'];
      return ['care', danger || /\bnot\b/.test(rest) ? 'Some parts only' : 'With care'];
    }
    if (/check|unknown/.test(t)) return ['care', 'Check first'];
    if (danger || /swelling|do not eat|don.t eat/.test(t)) return ['no', 'Don’t eat'];
    if (/^(non-?toxic|not (known to be )?(harmful|toxic)|safe)/.test(t) && !caveat) return ['ok', 'No known harm'];
    return ['care', /eat|edible/.test(t) ? 'Don’t eat' : 'Be careful'];
  }
  if (/unknown|until you/.test(t)) return ['care', 'Check first'];
  if (/mild/.test(t)) return ['care', 'Mildly toxic'];
  if (danger) return ['no', 'Toxic'];
  if (/^(non-?toxic|not toxic|generally safe|safe)/.test(t) && !caveat) return ['ok', 'Safe'];
  return ['care', 'Be careful'];
}
const MARK = { ok: Check, care: TriangleAlert, no: Ban };

export function Safety({ toxicity }) {
  const rows = [['pets', 'Pets', PawPrint, toxicity?.pets], ['people', 'People', Hand, toxicity?.humans]].filter((r) => r[3]);
  if (!rows.length) return null;
  return rows.map(([who, label, I, text]) => {
    const [level, word] = verdict(text, who);
    const M = MARK[level];
    return (
      <div key={who} className={`know safe-${level}`}>
        <span className="know-ico"><I /><i><M strokeWidth={3} /></i></span>
        <span className="know-label">{label}</span>
        <b>{word}</b>
        <p>{text}</p>
      </div>
    );
  });
}

const INK = '#0f2f38';
/** A leaf (or fruit) wearing the symptom, so the problem is recognisable before reading. */
function ProblemArt({ name, signs }) {
  const t = `${name} ${signs}`.toLowerCase();
  const has = (re) => re.test(t);
  const kind = has(/blossom end|split|fruit|crack/) ? 'fruit' : has(/caterpillar|slug|snail|hole|beetle|chew/) ? 'holes' : has(/mildew|white dust|powder/) ? 'dust'
    : has(/aphid|mite|bug|insect|scale|thrip|fly|flies|mealy|pest|borer|weevil/) ? 'bugs' : has(/wilt|droop/) ? 'wilt' : has(/mush|rot|soft|damping/) ? 'rot'
      : has(/spot|blight|rust|canker|scab/) ? 'spots' : has(/yellow|pale|chloro/) ? 'yellow' : has(/brown|scorch|burn|dry|crisp/) ? 'brown' : 'leaf';
  const leaf = { yellow: '#e6bf35', brown: '#6f9b45', rot: '#7d7a3a', wilt: '#8f9a48' }[kind] || '#4b8b3f';
  return (
    <svg viewBox="0 0 96 96" aria-hidden>
      <g filter="url(#gouache)">
        {kind === 'fruit' ? (
          <>
            <circle cx="48" cy="54" r="31" fill="#d4472b" /><path d="M24 44Q32 28 48 26" stroke="#f08a55" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d="M48 27L36 16M48 27L62 17M48 27L48 12M48 27L30 27M48 27L66 28" stroke="#3f7d3a" strokeWidth="6" strokeLinecap="round" />
            {has(/split|crack/) ? <path d="M40 34L46 50L38 62L47 78" stroke="#5c1a14" strokeWidth="5" fill="none" strokeLinejoin="round" /> : <ellipse cx="50" cy="77" rx="16" ry="8" fill="#3a1a16" />}
          </>
        ) : (
          <g transform={kind === 'wilt' ? 'rotate(62 48 60) translate(4 6)' : undefined}>
            <path d="M48 92C14 74 12 34 48 6C84 34 82 74 48 92Z" fill={leaf} /><path d="M48 92C82 74 84 34 48 6Z" fill={INK} opacity=".14" />
            <path d="M48 92V16M48 74L28 60M48 74L68 60M48 54L27 40M48 54L69 40M48 36L35 26M48 36L61 26" stroke="#f3e3a5" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".75" />
            {kind === 'spots' && [[34, 48, 7], [60, 34, 6], [62, 62, 8], [40, 70, 5], [46, 26, 4]].map(([x, y, r]) => <g key={`${x}${y}`}><circle cx={x} cy={y} r={r + 3.5} fill="#e6bf35" /><circle cx={x} cy={y} r={r} fill="#2a1a1c" /></g>)}
            {kind === 'dust' && [[34, 44, 11], [60, 36, 9], [56, 64, 12], [38, 68, 7], [48, 22, 6]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#fffaf0" opacity=".85" />)}
            {kind === 'holes' && [[33, 50, 8], [61, 38, 9], [58, 66, 7], [44, 28, 5]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#fff3e2" />)}
            {kind === 'rot' && <path d="M48 92C22 78 16 56 22 44C36 56 44 48 54 58C66 68 74 58 76 56C74 72 62 86 48 92Z" fill="#4a3320" />}
            {kind === 'brown' && <path d="M48 6C38 14 30 24 26 34L36 30L44 40L52 28L62 36L70 32C66 22 58 14 48 6Z" fill="#8a4b22" />}
            {kind === 'bugs' && [[34, 46, 20], [60, 34, -30], [58, 60, 50], [42, 68, -15], [48, 24, 10]].map(([x, y, a]) => <g key={`${x}${y}`} transform={`rotate(${a} ${x} ${y})`}><path d={`M${x - 8} ${y - 4}L${x + 8} ${y + 4}M${x + 8} ${y - 4}L${x - 8} ${y + 4}M${x - 8} ${y}H${x + 8}`} stroke={INK} strokeWidth="1.8" /><ellipse cx={x} cy={y} rx="4.6" ry="6.6" fill={has(/red|mite/) ? '#b5321f' : has(/white|mealy/) ? '#fffaf0' : '#1c3a1f'} /></g>)}
          </g>
        )}
      </g>
    </svg>
  );
}

export function GoodToKnow({ profile }) {
  const c = profile?.care || {};
  const tips = [
    ['Pruning', Scissors, c.pruning, '#f5bd92'], ['Repotting', Shovel, c.repotting, '#9fd0c2'], ['New plants', Sprout, c.propagation, '#e3dc82'],
    ['This season', CloudSun, c.seasonal_tips, '#bfe0e6'], ['Harvest', ShoppingBasket, profile?.growth?.harvest_info, '#f2a596'],
  ].filter((t) => t[2]);
  const problems = c.common_problems || [];
  return (
    <>
      {(tips.length > 0 || profile?.toxicity) && (
        <section>
          <h2 style={{ marginBottom: 14 }}>Good to know</h2>
          <div className="knows">
            <Safety toxicity={profile?.toxicity} />
            {tips.map(([label, I, text, wall]) => <div key={label} className="know" style={{ background: `var(--grain) ${wall}` }}><span className="know-ico"><I /></span><b>{label}</b><p>{text}</p></div>)}
          </div>
        </section>
      )}
      {problems.length > 0 && (
        <section>
          <h2 style={{ marginBottom: 14 }}>Watch out for</h2>
          <div className="woes">
            {problems.map((p) => (
              <div key={p.problem} className="woe">
                <ProblemArt name={p.problem} signs={p.signs} />
                <div><h3>{p.problem}</h3><p className="woe-signs">{p.signs}</p></div>
                <p className="woe-fix"><b>Fix</b><span>{p.fix}</span></p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
