import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, TrendingUp, CalendarDays } from 'lucide-react';
import { PlantArt, CatMark } from '../components/PlantArt.jsx';
import { Backdrop } from '../components/Scene.jsx';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Empty, StatusDot, TaskIcon } from '../components/ui.jsx';
import { ColumnChart, LineChart, Heatmap, MeterList, Sparkline } from '../components/Charts.jsx';
import { fmtHarvest } from '../components/Harvest.jsx';
import { cx } from '../lib/util.js';

const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '1 year']];
const ico = (type) => <TaskIcon type={type} />;
const TYPE = {
  water: [ico('water'), 'Watering'], fertilize: [ico('fertilize'), 'Feeding'], prune: [ico('prune'), 'Pruning'], harvest: [ico('harvest'), 'Harvests'], mist: [ico('mist'), 'Misting'],
  repot: [ico('repot'), 'Repotting'], rotate: [ico('rotate'), 'Turning'], pest_check: [ico('pest_check'), 'Pest checks'], custom: [ico('custom'), 'Other care'],
};
const dayLabel = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const dayShort = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const monthShort = (k) => new Date(`${k}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short' });
const kg = (g) => (g >= 1000 ? `${(g / 1000).toFixed(1)} kg` : `${Math.round(g)} g`);

function Stat({ label, value, sub, delta }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <b className="kpi-value">{value}</b>
      {(sub || delta) && <span className="kpi-sub">{delta}{sub}</span>}
    </div>
  );
}

/** The whole page sits in the night jungle, whichever theme is on, so it borrows the dark palette. */
const Jungle = ({ hero, children }) => (
  <div className="page wide jungle" data-theme="dark">
    {hero}
    <div className="jungle-in">{children}</div>
  </div>
);

export default function Progress() {
  const { garden, version } = useApp();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    api(`/gardens/${garden.id}/history?days=${days}`).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [garden.id, days, version]);

  if (!data) return <Jungle><div className="skeleton" style={{ height: 320 }} /><div className="skeleton" style={{ height: 240 }} /></Jungle>;
  const t = data.totals;
  if (!t.plants) return <Jungle><Empty art="sprout" title="No plants yet" action={<Link to="/plants" className="btn">Add your first plant</Link>}>Add plants and log care to watch your garden grow here.</Empty></Jungle>;

  const diff = t.care - t.careBefore;
  const careSeries = data.bucket === 'day'
    ? data.daily.map((d) => ({ key: d.date, label: dayLabel(d.date), short: dayShort(d.date), value: d.care, lines: Object.entries(d.byType).map(([k, n]) => `${TYPE[k]?.[1] || k}: ${n}`) }))
    : data.harvestBuckets.map((b) => ({ key: b.key, label: data.bucket === 'month' ? monthShort(b.key) : `Week of ${dayShort(b.key)}`, short: data.bucket === 'month' ? monthShort(b.key) : dayShort(b.key), value: b.care }));
  const harvestBy = data.harvestBuckets.map((b) => ({
    key: b.key, value: b.grams,
    label: data.bucket === 'day' ? dayLabel(b.key) : data.bucket === 'month' ? monthShort(b.key) : `Week of ${dayShort(b.key)}`,
    short: data.bucket === 'day' ? dayShort(b.key) : data.bucket === 'month' ? monthShort(b.key) : dayShort(b.key),
    lines: [b.items ? `${b.items} pieces` : null, b.bunches ? `${b.bunches} bunches` : null, b.harvests ? `${b.harvests} harvest${b.harvests === 1 ? '' : 's'}` : null].filter(Boolean),
  }));
  const healthPts = data.daily.map((d) => ({ key: d.date, label: dayLabel(d.date), short: dayShort(d.date), value: d.health }));
  const healthDays = healthPts.filter((p) => p.value != null).length;
  const h = t.harvest;

  return (
    <Jungle hero={(
      <header className="jungle-hero">
        <Backdrop day={false} />
        <div className="jungle-text">
          <h1>Progress</h1>
          <p>How {garden.name} is doing, day by day.</p>
          <div className="chips range-row" role="group" aria-label="Time range">
            {RANGES.map(([d, l]) => <button key={d} className={cx('chip', days === d && 'on')} onClick={() => setDays(d)} aria-pressed={days === d}>{l}</button>)}
          </div>
        </div>
        <div className="grove">
          {data.plantHealth.slice(0, 9).map((p) => (
            <Link key={p.id} to={`/plants/${p.id}`} aria-label={p.nickname} title={p.nickname}><PlantArt plant={p} droop={['sick', 'needs_attention'].includes(p.status)} /></Link>
          ))}
        </div>
        <div className="ledge" aria-hidden />
      </header>
    )}>
      <div className={cx('stack-lg', loading && 'refetching')}>
        <div className="kpi-row">
          <Stat label="Care actions" value={t.care.toLocaleString()}
            delta={t.careBefore || t.care ? <span className={diff >= 0 ? 'up' : 'down'}>{diff >= 0 ? '▲' : '▼'} {Math.abs(diff)} </span> : null}
            sub={t.careBefore || t.care ? `vs previous ${days} days` : null} />
          <Stat label="Active days" value={t.activeDays} sub={`of ${days}`} />
          <Stat label="Streak" value={`${t.streak} day${t.streak === 1 ? '' : 's'}`} sub={`best ${t.bestStreak} day${t.bestStreak === 1 ? '' : 's'}`} />
          <Stat label="Harvested" value={h.harvests ? (h.grams ? kg(h.grams) : fmtHarvest(h)) : '—'} sub={h.harvests ? `${h.harvests} harvest${h.harvests === 1 ? '' : 's'}${h.grams && (h.items || h.bunches) ? ` + ${[h.items && `${h.items} pieces`, h.bunches && `${h.bunches} bunches`].filter(Boolean).join(', ')}` : ''}` : 'none logged yet'} />
          <Stat label="Garden health" value={t.health != null ? `${t.health}%` : '—'} sub={`${t.plants} plant${t.plants === 1 ? '' : 's'}${t.newPlants ? `, ${t.newPlants} new` : ''}`} />
        </div>

        <div className="card pad-lg">
          <div className="card-head"><h2>Care through the days</h2><span className="small muted">{t.care} action{t.care === 1 ? '' : 's'}</span></div>
          <Heatmap days={data.daily.map((d) => ({ date: d.date, value: d.care, label: dayLabel(d.date) }))} format={(v) => `${v} care action${v === 1 ? '' : 's'}`} ariaLabel={`Care actions per day over the last ${days} days`} />
          {days > 7 && <div style={{ marginTop: 16 }}><ColumnChart data={careSeries} ariaLabel="Care actions over time" format={(v) => `${v} action${v === 1 ? '' : 's'}`} /></div>}
        </div>

        <div className="grid-2">
          <div className="card">
            <div className="card-head"><h3>What you did</h3></div>
            {Object.keys(data.byType).length
              ? <MeterList rows={Object.entries(data.byType).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, label: TYPE[k]?.[1] || k, icon: TYPE[k]?.[0], value: n }))} />
              : <p className="small muted">No care logged in this period.</p>}
          </div>
          <div className="card">
            <div className="card-head"><h3>Who’s helping</h3></div>
            {data.members.length
              ? <MeterList rows={data.members.map((m, i) => ({ key: `${m.name}${i}`, label: m.name, value: m.count, display: `${m.count}` }))} />
              : <p className="small muted">Nobody has logged care in this period.</p>}
          </div>
        </div>

        <div className="card pad-lg">
          <div className="card-head"><h2>Harvest</h2><span className="small muted">{h.harvests ? fmtHarvest(h) : 'nothing yet'}</span></div>
          {h.harvests ? (
            <div className="stack-lg">
              {h.grams > 0 && <ColumnChart data={harvestBy} color="var(--viz-2)" format={(v) => kg(v)} ariaLabel="Harvest weight over time" />}
              <MeterList color="var(--viz-2)" rows={data.harvestByPlant.map((p) => ({ key: p.id, label: p.nickname, icon: <CatMark c={p.category} />, value: p.grams || p.items + p.bunches, display: fmtHarvest(p) }))} />
            </div>
          ) : <p className="small muted">Tap <b>Harvested</b> on a plant (or tell Fern “I picked 300 g of tomatoes”) to start tracking what your garden gives you.</p>}
        </div>

        <div className="card pad-lg">
          <div className="card-head"><h2>Garden health</h2><span className="small muted">share of plants doing well</span></div>
          {healthDays > 1
            ? <LineChart points={healthPts} yMax={100} format={(v) => `${v}%`} ariaLabel="Share of plants doing well, per day" />
            : <p className="small muted">Verdant records your garden’s health every day. The trend appears here after a couple of days.</p>}
          <div className="stack" style={{ marginTop: 14, gap: 0 }}>
            {data.plantHealth.map((p) => (
              <Link key={p.id} to={`/plants/${p.id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                <PlantArt plant={p} sway={false} droop={['sick', 'needs_attention'].includes(p.status)} />
                <span className="spacer"><b>{p.nickname}</b><br /><StatusDot status={p.status} /></span>
                {p.checks.length > 0
                  ? <span className="row" style={{ gap: 8 }}><Sparkline values={p.checks.map((c) => c.score)} /><span className="small"><b>{p.checks.at(-1).score}</b><span className="muted">/100</span></span></span>
                  : <span className="tiny muted">no checks yet</span>}
              </Link>
            ))}
          </div>
        </div>

        {data.milestones.length > 0 && (
          <div className="card">
            <div className="card-head"><h3>Milestones</h3></div>
            {data.milestones.map((m) => (
              <div key={m.title + m.date} className="list-row">{/harvest/i.test(m.title) ? <TaskIcon type="harvest" /> : /plant/i.test(m.title) ? <CatMark c="other" /> : <Award size={19} aria-hidden />}<span className="spacer"><b>{m.title}</b></span><span className="tiny muted">{dayShort(m.date)}</span></div>
            ))}
          </div>
        )}

        <details className="card">
          <summary className="bold small" style={{ cursor: 'pointer' }}>View the numbers as a table</summary>
          <div style={{ overflowX: 'auto', marginTop: 10 }}>
            <table className="data-table">
              <thead><tr><th>Day</th><th>Care actions</th><th>Harvest</th><th>Health</th><th>Plants</th></tr></thead>
              <tbody>
                {[...data.daily].reverse().map((d) => (
                  <tr key={d.date}>
                    <td>{dayLabel(d.date)}</td><td>{d.care}</td>
                    <td>{d.harvests ? [d.grams && kg(d.grams), d.items && `${d.items} pcs`, d.bunches && `${d.bunches} bunches`].filter(Boolean).join(', ') || d.harvests : ''}</td>
                    <td>{d.health != null ? `${d.health}%` : ''}</td><td>{d.plants}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <div className="grid-2">
          <Link to="/calendar" className="card row tint-green" style={{ textDecoration: 'none', color: 'inherit', border: 0 }}><CalendarDays /><span className="spacer"><b>Sowing calendar</b><br /><span className="small">What to sow and plant this month</span></span></Link>
          <Link to="/chat" className="card row tint-sky" style={{ textDecoration: 'none', color: 'inherit', border: 0 }}><TrendingUp /><span className="spacer"><b>Ask Fern</b><br /><span className="small">“How much have I harvested?”</span></span></Link>
        </div>
      </div>
    </Jungle>
  );
}
