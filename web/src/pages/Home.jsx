import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ScanSearch, Snowflake, Flame, CloudRain, Wind, SunMedium, Droplet, ArrowRight, MapPin } from 'lucide-react';
import { useWaiting } from '../lib/waiting.js';
import LocationSheet from '../components/LocationSheet.jsx';
import { api, photoUrl } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Bed } from '../components/Bed.jsx';
import { PlantArt, CatMark } from '../components/PlantArt.jsx';
import { TaskItem } from '../components/Tasks.jsx';
import { WeatherIcon, TaskIcon } from '../components/ui.jsx';
import { STEP } from '../lib/seeds.js';
import { greeting, isToday, ago, CATEGORY_META } from '../lib/util.js';

const ADV = {
  frost: { icon: Snowflake, tint: 'tint-sky' }, heat: { icon: Flame, tint: 'tint-terra' }, rain: { icon: CloudRain, tint: 'tint-sky' },
  wind: { icon: Wind, tint: 'tint-green' }, uv: { icon: SunMedium, tint: 'tint-sun' }, dry: { icon: Droplet, tint: 'tint-sun' },
};
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function Week({ forecast }) {
  return (
    <section>
      <h2 style={{ marginBottom: 14 }}>The week ahead</h2>
      <div className="week">
        {forecast.daily.map((d, i) => (
          <div key={d.date} className="wday" title={`${d.text}, rain ${d.rain} mm, UV ${d.uv}`}>
            <span className="bold">{i === 0 ? 'Today' : new Date(d.date + 'T12:00').toLocaleDateString([], { weekday: 'short' })}</span>
            <WeatherIcon icon={d.icon} />
            <span><span className="hi">{Math.round(d.max)}°</span> <span className="muted">{Math.round(d.min)}°</span></span>
            <span className="rain">{d.rainChance ?? 0}% rain</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** "Sow this month" from the sowing calendar. */
function SowRack({ garden }) {
  const [cal, setCal] = useState(null);
  useEffect(() => {
    setCal(null);
    if (garden.lat == null) return;
    api(`/gardens/${garden.id}/calendar`).then(setCal).catch(() => {});
  }, [garden.id, garden.lat]);
  if (!cal) return null;
  const now = cal.crops.filter((c) => c.months[cal.month].sow === 'good');
  const trays = cal.crops.filter((c) => c.months[cal.month].indoors);
  if (!now.length && !trays.length) return null;
  // Take turns between categories so the rack isn't twelve vegetables in a row.
  const groups = ['vegetable', 'flower', 'herb', 'fruit'].map((k) => now.filter((c) => c.category === k));
  const pick = Array.from({ length: 12 }, (_, i) => groups.map((g) => g[i])).flat().filter(Boolean).slice(0, 12);
  return (
    <section>
      <div className="card-head" style={{ marginBottom: 6 }}><h2>Sow in {MONTH_NAMES[cal.month]}</h2><Link to="/calendar" className="bold">All {now.length} in the calendar</Link></div>
      <div className="sow-rack">
        {pick.map((c) => <Link key={c.key} to="/calendar" className={`mini-packet cat-${c.category}`}><PlantArt plant={c} sway={false} />{c.name}</Link>)}
      </div>
      {trays.length > 0 && <p style={{ marginTop: 10 }}><b>Start in trays:</b> {trays.slice(0, 4).map((c) => c.name).join(', ')}</p>}
    </section>
  );
}

