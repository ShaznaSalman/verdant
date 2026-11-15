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

export default function Home() {
  const { user, garden, version, bump } = useApp();
  const [plants, setPlants] = useState(null);
  const [tasks, setTasks] = useState(null);
  const [progress, setProgress] = useState(null);
  const [activity, setActivity] = useState([]);
  const [weather, setWeather] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [seedJobs, setSeedJobs] = useState([]);
  const load = useCallback(() => {
    if (!garden) return;
    api(`/gardens/${garden.id}/plants`).then((d) => setPlants(d.plants)).catch(() => setPlants([]));
    api(`/tasks?gardenId=${garden.id}&days=7`).then((d) => setTasks(d.tasks)).catch(() => setTasks([]));
    api(`/gardens/${garden.id}/progress?days=30`).then((d) => setProgress(d.progress)).catch(() => {});
    api(`/gardens/${garden.id}/seeds?brief=1`).then((d) => setSeedJobs(d.sowings.filter((s) => s.step.due <= d.today))).catch(() => {});
    api(`/gardens/${garden.id}/activity`).then((d) => setActivity(d.activity)).catch(() => {});
  }, [garden?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load, version]);
  useEffect(() => {
    setWeather(null);
    if (garden?.lat != null) api(`/gardens/${garden.id}/weather`).then(setWeather).catch(() => {});
  }, [garden?.id, garden?.lat, garden?.lon]);
  const { waiting, add, adding } = useWaiting(garden, plants);
  if (!garden) return null;

  const today = (tasks || []).filter((t) => isToday(t.next_due));
  const upcoming = (tasks || []).filter((t) => !isToday(t.next_due)).slice(0, 5);
  const f = weather?.forecast;

  return (
    <div className="page wide">
      {placing && <LocationSheet onClose={() => setPlacing(false)} />}
      <div className="plot">
        <Bed plants={plants} forecast={f} onCared={bump} waiting={waiting} onPlant={add} planting={adding}>
          <div>
            <span className="date">{new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <h1>{greeting()}, {user.name.split(' ')[0]}</h1>
          </div>
          <div className="bed-now">
            {f ? <><b>{Math.round(f.current.temp)}°</b>{f.current.text}<br /><button className="place-btn" onClick={() => setPlacing(true)} title="Change location"><MapPin size={15} /> {garden.location_name?.split(',')[0] || 'Change location'}</button></>
              : garden.lat == null && <button className="btn sm" onClick={() => setPlacing(true)}><MapPin /> Set your location</button>}
          </div>
        </Bed>
        <div className="soil">
          <div className="soil-in">
            <section>
              <h2>{today.length ? `${today.length} thing${today.length === 1 ? '' : 's'} to do today` : 'Today'}</h2>
              {tasks === null ? <p className="muted">Checking on your plants…</p>
                : today.length ? <div className="tasks">{today.map((t) => <TaskItem key={t.id} task={t} onDone={() => bump()} />)}</div>
                  : plants?.length ? <p>Nothing needs you today. Everything is watered and fed.</p>
                    : <div className="stack" style={{ alignItems: 'flex-start' }}><p>Your bed is empty. Photograph a plant and Verdant will name it, plant it here and set up its care.</p><Link to="/identify" className="btn" style={{ background: '#f3ab2c', color: '#0f2f38' }}><ScanSearch /> Identify your first plant</Link></div>}
            </section>
            {seedJobs.length > 0 && (
              <section>
                <h2>Seedlings</h2>
                {seedJobs.slice(0, 5).map((s) => (
                  <Link key={s.id} to="/seeds?tab=seedlings" className="soon"><span className="spacer"><b>{STEP[s.step.id].title}</b></span><span className="muted">{s.name}</span></Link>
                ))}
              </section>
            )}
            {upcoming.length > 0 && (
              <section>
                <h2>Coming up</h2>
                {upcoming.map((t) => (
                  <Link key={t.id} to={`/plants/${t.plant_id}`} className="soon">
                    <span className="spacer"><b>{t.label}</b> {t.nickname}</span>
                    <span className="muted">{new Date(t.next_due).toLocaleDateString([], { weekday: 'short', day: 'numeric' })}</span>
                  </Link>
                ))}
              </section>
            )}
          </div>
        </div>
      </div>

      <div className="home-rest">
        {weather?.advisories?.length > 0 && (
          <div className="stack">
            {weather.advisories.map((a) => {
              const { icon: I, tint } = ADV[a.kind] || ADV.rain;
              return <div key={a.kind + a.date} className={`alert ${tint}`}><I size={24} className="a-ico" /><div><strong>{a.title}</strong><p>{a.body}</p></div></div>;
            })}
          </div>
        )}
        {f && <Week forecast={f} />}
        <SowRack garden={garden} />

        <div className="grid-2" style={{ gap: 38, alignItems: 'start' }}>
          {progress?.plantCount > 0 && (
            <section>
              <h2 style={{ marginBottom: 14 }}>The last 30 days</h2>
              <div className="tally">
                <div><b>{progress.healthScore}</b><span>health out of 100</span></div>
                <div><b>{progress.careActions}</b><span>care actions</span></div>
                <div><b>{progress.streak}</b><span>day streak</span></div>
              </div>
              <p style={{ margin: '14px 0 16px', display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                {Object.entries(progress.byCategory).map(([c, n]) => <span key={c}><CatMark c={c} /> {n} {(n === 1 ? CATEGORY_META[c]?.one : CATEGORY_META[c]?.label)?.toLowerCase()}</span>)}
              </p>
              <Link to="/progress" className="btn">See it day by day <ArrowRight /></Link>
            </section>
          )}
          {activity.length > 0 && (
            <section>
              <div className="card-head" style={{ marginBottom: 6 }}><h2>Garden diary</h2><Link to="/garden" className="bold">Invite someone</Link></div>
              {activity.slice(0, 6).map((a) => (
                <Link key={a.id} to={`/plants/${a.plant_id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit', padding: '9px 0', borderColor: 'var(--bg-2)' }}>
                  {a.type === 'added' ? <CatMark c="other" /> : <TaskIcon type={a.type} />}
                  <span className="spacer"><b>{a.user_name || 'Someone'}</b> {verb(a.type)} <b>{a.nickname}</b>{a.note && a.type === 'note' ? `: “${a.note.slice(0, 60)}”` : ''}</span>
                  <span className="small muted">{ago(a.created_at)}</span>
                  {a.photo && <img src={photoUrl(a.photo)} alt="" style={{ width: 34, height: 34, borderRadius: 4, objectFit: 'cover' }} />}
                </Link>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

export function verb(type) {
  return { water: 'watered', fertilize: 'fed', prune: 'pruned', repot: 'repotted', mist: 'misted', rotate: 'rotated', harvest: 'harvested', pest_check: 'checked for pests:', note: 'wrote about', photo: 'added a photo of', health: 'ran a health check on', added: 'added', bloom: 'spotted a bloom on', custom: 'cared for' }[type] || 'updated';
}
