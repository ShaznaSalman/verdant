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

