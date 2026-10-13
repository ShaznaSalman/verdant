// Fern's answers about growing from seed. Works without a location or an AI key.
import { all, parse } from './db.js';
import { localDate } from './care.js';
import { findGuide, guideText, depthText, keeps } from './seedGuide.js';
import { nextStep } from './seeds.js';

const STORE = 'Store them fully dry in a labelled paper envelope, inside a closed jar, somewhere cool and dark.';
const ago = (n) => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);

/** The reply, or null when the question is about something else (or only about when to sow: the calendar answers that). */
export function seedAnswer(question, garden) {
  const t = question.toLowerCase().replace(/[’‘]/g, "'");
  if (!/\b(seeds?|seedlings?|sprout(s|ed|ing)?|germinat\w*|sow(n|ed|ing)?)\b/.test(t)) return null;
  const g = findGuide(t), name = g?.name.replace(/ \(.*/, '').toLowerCase();

  if (/\b(what|which|list|show|how many)\b.*\bseeds?\b.*\b(do i have|have i|i have|i own|i've got|in my)\b|\bmy seed (box|packets?)\b|\b(list|show)( me)? my seeds\b/.test(t)) {
    const box = all('SELECT name, variety, count FROM seeds WHERE garden_id = ? ORDER BY name', garden.id);
    if (!box.length) return 'Your seed box is empty. Add packets on the **Seeds** page and I’ll tell you when to sow them.';
    const rows = box.slice(0, 20).map((s) => `- **${s.name}**${s.variety ? ` (${s.variety})` : ''}${s.count != null ? `: ${s.count} left` : ''}`);
    return `You have ${box.length} packet${box.length === 1 ? '' : 's'}:\n${rows.join('\n')}${box.length > 20 ? `\n\n…and ${box.length - 20} more on the **Seeds** page.` : ''}`;
  }

  if (/\b(old|expired?|still good|out of date|viab\w*|last|how long)\b/.test(t) && /\b(old|expired?|good|date|viab\w*|last|keep|stay|store)\b/.test(t)) {
    const life = g && g.way !== 'other' ? `**${g.name} seeds:** ${keeps(g).toLowerCase()}.` : 'Most seeds keep for 2–4 years if they stay cool and dry.';
    return `${life}${g?.years === 0 ? '' : '\n\n**To test old seeds:** fold 10 in a damp paper towel inside a bag and keep them warm. If 7 or more sprout, they’re fine. If 3–6 do, sow extra. If fewer do, buy fresh ones.'}`;
  }

  if (/\b(sav(e|ing)|collect(ing)?|harvest(ing)?|stor(e|ing)|keep(ing)?|dry(ing)?)\b/.test(t) && /\bseeds\b|\bseed (sav|from)/.test(t)) {
    if (g?.way === 'other') return guideText(g);
    if (!g) return `**To save seeds**, let them ripen fully on your healthiest plant, then dry them in the shade for 1–2 weeks. ${STORE}\n\nAsk about one plant for the details, like “how do I save tomato seeds?”`;
    return `**Saving ${name} seeds**\n\n${g.save}${g.years === 0 ? '' : `\n\n${STORE} ${keeps(g)}.`}\n\nIf your plant came from a packet marked **F1**, its seeds won’t grow into the same plant.`;
  }

  if (/\b(leggy|stretch\w*|floppy|tall and thin|thin and tall|long and thin)\b/.test(t)) {
    return '**Tall, floppy seedlings** want more light. Move them to your brightest place and turn them every day. When you move them on, plant them a little deeper. This works especially well for tomatoes.';
  }
  if (/\b(damping|f[ae]ll(ing|en)? over|collaps\w*|dying|died|die|rot(ting|ted)?)\b/.test(t)) {
    return '**Seedlings that suddenly fall over** usually have **damping off**, a mould at soil level. It can’t be cured, so take those out quickly.\n\nFor the rest, water from below, let the surface dry a little and give them moving air. Next time, use fresh seed mix and clean trays.';
  }

  if (/\b(not|no|never|none|nothing|why|fail\w*|yet|\w+n't|didnt|havent|wont|isnt|arent)\b/.test(t) && /sprout|germinat|com(e|ing) up|grow|seeds/.test(t) && !/\bwhen\b/.test(t)) {
    if (g?.way === 'other') return guideText(g);
    const today = localDate(garden.timezone);
    const s = g && all("SELECT * FROM sowings WHERE garden_id = ? AND guide = ? AND status = 'growing' ORDER BY sown_on DESC LIMIT 1", garden.id, g.id)[0];
    const age = s && Math.round((Date.parse(today) - Date.parse(s.sown_on)) / 86400000);
    const step = s && nextStep({ ...s, done: parse(s.done, {}), details: parse(s.details, null) }, today);
    if (step?.id === 'sprout') return `Give them a little longer. You sowed **${s.name}** ${ago(age)}, and they take **${step.from}–${step.to} days** to sprout. Keep the soil damp and at ${g.warm[0]}–${g.warm[1]}°C.`;
    const why = [
      g ? `**Too cold or too hot:** ${name} sprouts best at ${g.warm[0]}–${g.warm[1]}°C.` : '**Too cold or too hot:** most seeds like 18–28°C.',
      '**Dried out or soaked:** the soil should feel like a wrung-out sponge.',
      g ? `**Wrong depth:** sow it ${depthText(g.depth)}.` : '**Too deep:** cover seeds with only 2–3 times their own thickness.',
      g?.nick && '**Hard coat:** nick or file it first so water can get in.',
      g?.soak && `**Not soaked:** give them ${g.soak} hours in water first.`,
      g ? `**Old seeds:** ${keeps(g).toLowerCase()}.` : '**Old seeds:** most keep for 2–4 years.',
    ].filter(Boolean).map((w) => `- ${w}`).join('\n');
    const lead = step?.id === 'late' ? `You sowed **${s.name}** ${ago(age)}, so they are late. ` : g ? `**${g.name}** normally takes ${g.days[0]}–${g.days[1]} days to sprout. ` : '';
    return `${lead}If nothing is showing, the usual reasons are:\n${why}\n\nDig one up gently. If it’s firm, wait a little longer. If it’s soft, start again.`;
  }

  if (g && !/\bwhen\b|\bmonths?\b|\bthis (week|season)\b/.test(t) && /\b(how|deep|depth|apart|spacing|soak|warm|temperature|trays?|from seeds?|light|dark|start|tell|about|can i|should i)\b/.test(t)) {
    return `${guideText(g)}\n\n${g.way === 'other' ? '' : 'Once you’ve sown some, add it on the **Seeds** page and I’ll remind you what to do next.'}`.trim();
  }
  return null;
}
