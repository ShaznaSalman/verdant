export const CATEGORY_META = {
  vegetable: { label: 'Vegetables', one: 'Vegetable' },
  fruit: { label: 'Fruits', one: 'Fruit' },
  herb: { label: 'Herbs', one: 'Herb' },
  flower: { label: 'Flowers', one: 'Flower' },
  houseplant: { label: 'Houseplants', one: 'Houseplant' },
  succulent: { label: 'Succulents & cacti', one: 'Succulent' },
  tree: { label: 'Trees & shrubs', one: 'Tree / shrub' },
  grass: { label: 'Grasses', one: 'Grass' },
  other: { label: 'Other', one: 'Other' },
};
export const CATEGORIES = Object.keys(CATEGORY_META);

export const STATUS_META = {
  thriving: { label: 'Thriving', color: '#3f8a4c' },
  ok: { label: 'Doing okay', color: '#a6b934' },
  needs_attention: { label: 'Needs attention', color: '#f3ab2c' },
  sick: { label: 'Unwell', color: '#d4502f' },
  dormant: { label: 'Resting', color: '#a493ad' },
};

export const LIGHT_LABEL = {
  full_sun: 'Full sun', partial_sun: 'Part sun', partial_shade: 'Part shade', full_shade: 'Shade',
  bright_indirect: 'Bright, indirect', medium_indirect: 'Medium, indirect', low_light: 'Low light',
};

export const SOIL_TYPES = ['loam', 'sandy', 'clay', 'silt', 'peaty', 'chalky', 'potting mix', 'raised-bed mix'];
export const SETTINGS = [
  { id: 'outdoor', label: 'Garden / yard' },
  { id: 'balcony', label: 'Balcony / patio' },
  { id: 'indoor', label: 'Indoors' },
  { id: 'greenhouse', label: 'Greenhouse' },
  { id: 'mixed', label: 'A bit of everything' },
];

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
export function dueText(iso) {
  const d = new Date(iso);
  const days = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return 'Since yesterday';
  if (days === 0) return d < new Date() ? 'Due now' : `Today, ${d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
  return rtf.format(days, 'day');
}
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const isOverdue = (iso) => new Date(iso) < new Date();
export const isToday = (iso) => startOfDay(new Date(iso)).getTime() <= startOfDay(new Date()).getTime();

export function ago(dateStr) {
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T') + 'Z');
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  if (s < 86400 * 7) return rtf.format(-Math.round(s / 86400), 'day');
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });
}

export function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export const pct = (x) => `${Math.round((x || 0) * 100)}%`;
export const cx = (...a) => a.filter(Boolean).join(' ');
