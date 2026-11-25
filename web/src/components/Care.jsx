import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { LIGHT_LABEL } from '../lib/util.js';

function Match({ status, children }) {
  const I = status === 'good' ? CheckCircle2 : status === 'warn' ? AlertTriangle : XCircle;
  return <span className={`match ${status}`}><I size={13} /> {children}</span>;
}

function soilMatch(care, garden) {
  if (!garden?.soil_type || !care.soil?.types?.length) return null;
  const g = garden.soil_type.toLowerCase();
  const types = care.soil.types.join(' ').toLowerCase();
  if (types.includes(g) || (g === 'loam' && /loam|any|most/.test(types)) || (g.includes('potting') && /potting|well-drain/.test(types))) return <Match status="good">Your {g} soil suits it</Match>;
  if (g === 'clay' && /drain|sandy|gritty|cactus/.test(types)) return <Match status="bad">Clay holds water; add grit or use a raised bed</Match>;
  return <Match status="warn">Your soil is {g}; mix in what it likes</Match>;
}

function tempMatch(care, forecast, indoor) {
  const t = care.temperature;
  if (!t || !forecast || indoor) return null;
  const lo = Math.min(...forecast.daily.map((d) => d.min));
  const hi = Math.max(...forecast.daily.map((d) => d.max));
  if (lo < t.min_c) return <Match status="bad">Nights down to {Math.round(lo)}° this week: protect it</Match>;
  if (hi > t.max_c) return <Match status="bad">Highs of {Math.round(hi)}° this week: give shade</Match>;
  if (lo < t.ideal_min_c || hi > t.ideal_max_c) return <Match status="warn">This week {Math.round(lo)}–{Math.round(hi)}°: a bit outside ideal</Match>;
  return <Match status="good">This week&rsquo;s {Math.round(lo)}–{Math.round(hi)}° is ideal</Match>;
}

export function CareGrid({ profile, garden, forecast, indoor }) {
  const c = profile?.care;
  if (!c) return null;
  const tiles = [
    { label: 'Water', value: c.water && `Every ${c.water.interval_days} day${c.water.interval_days === 1 ? '' : 's'}`, note: [c.water?.amount, c.water?.notes].filter(Boolean).join('. ') },
    { label: 'Light', value: LIGHT_LABEL[c.light?.level] || c.light?.level, note: [c.light?.hours_min ? `At least ${c.light.hours_min} h of sun` : null, c.light?.notes].filter(Boolean).join('. ') },
    { label: 'Temperature', value: c.temperature && `${c.temperature.ideal_min_c}–${c.temperature.ideal_max_c}°C ideal`, note: c.temperature && `Survives ${c.temperature.min_c}° to ${c.temperature.max_c}°C`, match: tempMatch(c, forecast, indoor) },
    { label: 'Humidity', value: c.humidity?.level && c.humidity.level[0].toUpperCase() + c.humidity.level.slice(1), note: c.humidity?.notes },
    { label: 'Soil', value: c.soil?.types?.slice(0, 2).join(', '), note: [c.soil?.ph_min ? `pH ${c.soil.ph_min}–${c.soil.ph_max}` : null, c.soil?.notes].filter(Boolean).join('. '), match: soilMatch(c, garden) },
    { label: 'Feeding', value: c.fertilizer && `Every ${c.fertilizer.interval_days} days`, note: [c.fertilizer?.type, c.fertilizer?.notes].filter(Boolean).join('. ') },
  ].filter((t) => t.value);
  return (
    <div className="care-grid">
      {tiles.map(({ label, value, note, match }) => (
        <div key={label} className="care-tile">
          <span className="ct-label">{label}</span>
          <span className="ct-value">{value}</span>
          {match}
          {note && <span className="ct-note">{note}</span>}
        </div>
      ))}
    </div>
  );
}
