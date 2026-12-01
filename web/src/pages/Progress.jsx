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

