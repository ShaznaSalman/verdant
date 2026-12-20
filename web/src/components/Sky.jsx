// The sky over the garden map: its light, its weather, the glow of lamps after dark, and the buttons to change it.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sun, Moon, Sunset, CloudSun, Cloud, CloudFog, CloudRain, CloudLightning, Snowflake, Clock3, MapPin, ChevronDown } from 'lucide-react';
import { mix } from './brush.jsx';
import { DECOR, LIT } from './Decor.jsx';
import { Drift } from './Scene.jsx';
import { cx } from '../lib/util.js';

const TIMES = [['auto', 'Real time', Clock3], ['day', 'Day', Sun], ['dusk', 'Sunset', Sunset], ['night', 'Night', Moon]];
const WEATHERS = [['auto', 'Real weather', MapPin], ['sun', 'Clear', Sun], ['cloud-sun', 'Some cloud', CloudSun], ['cloud', 'Cloudy', Cloud], ['fog', 'Fog', CloudFog], ['rain', 'Rain', CloudRain], ['storm', 'Storm', CloudLightning], ['snow', 'Snow', Snowflake]];
const nameOf = (list, id) => list.find(([k]) => k === id) || list[1];

export function SkyControl({ sky, garden }) {
  const [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const shut = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', shut); document.addEventListener('keydown', shut);
    return () => { document.removeEventListener('pointerdown', shut); document.removeEventListener('keydown', shut); };
  }, [open]);
  const weather = sky.weather === 'drizzle' ? 'rain' : sky.weather;
  const [, time, T] = nameOf(TIMES, sky.time), [, what, W] = nameOf(WEATHERS, weather), real = sky.pick.time === 'auto' && sky.pick.weather === 'auto';
  const Pick = ({ label, list, field }) => (
    <div className="field"><span>{label}</span><div className="sky-picks">{list.map(([id, name, I]) => <button key={id} type="button" className={cx('chip', sky.pick[field] === id && 'on')} aria-pressed={sky.pick[field] === id} onClick={() => sky.choose({ [field]: id })}><I size={16} /> {name}</button>)}</div></div>
  );
  return (
    <div className="sky-control" ref={box}>
      <button type="button" className="chip sky-btn" aria-expanded={open} onClick={() => setOpen(!open)}><T size={17} /><span>{time}</span>{(weather !== 'sun' || sky.time === 'day') && <W size={17} />}<span>{what}</span><ChevronDown size={15} /></button>
      {open && (
        <div className="sky-panel" role="group" aria-label="Sky over the map">
          <Pick label="Time of day" list={TIMES} field="time" />
          <Pick label="Weather" list={WEATHERS} field="weather" />
          {sky.located ? <p className="small muted">{real ? 'Following' : 'Choose “Real” to follow'} the sky over {garden.location_name?.split(',')[0] || 'your garden'}{sky.forecast ? `: ${sky.forecast.current.text.toLowerCase()}, ${Math.round(sky.forecast.current.temp)}°C` : ''}.</p>
            : <p className="small muted">Real time follows this device’s clock. <Link to="/garden">Set your garden’s location</Link> to match its sunset and weather.</p>}
        </div>
      )}
    </div>
  );
}

const CLOUD = 'M14 50a14 14 0 0 1 0-28 20 20 0 0 1 36-12 17 17 0 0 1 30 6 17 17 0 0 1 26 34Z';
/** Weather passing in front of the map. It never gets in the way of a tap. */
export function MapWeather({ weather, time, drift }) {
  const wet = ['rain', 'drizzle', 'storm'].includes(weather), clouds = { sun: 0, 'cloud-sun': 3, fog: 2 }[weather] ?? 5;
  const air = weather === 'snow' ? 'snow' : wet ? null : time === 'night' && ['butterflies', 'pollen', 'fireflies'].includes(drift) ? 'fireflies' : drift;
  return (
    <div className={cx('gm-weather', `at-${time}`)} aria-hidden>
      {Array.from({ length: clouds }, (_, i) => (
        <span key={i} className="gm-cloud" style={{ top: `${[2, 44, 20, 62, 8, 32][i]}%`, '--cw': `${[190, 150, 230, 170, 210, 140][i]}px`, '--d': `${[80, 110, 95, 125, 140, 100][i]}s`, '--o': `${-[20, 78, 50, 30, 112, 8][i]}s` }}>
          <svg className="shade" viewBox="0 0 120 50"><path d={CLOUD} /></svg><svg viewBox="0 0 120 50"><path d={CLOUD} fill={wet && i % 2 === 0 ? 'var(--gc2)' : 'var(--gc)'} /></svg>
        </span>
      ))}
      {wet && <div className="gm-rain">{Array.from({ length: weather === 'drizzle' ? 26 : 60 }, (_, i) => <i key={i} style={{ left: `${(i * 29.3) % 104}%`, animationDelay: `${-((i * 0.37) % 1.1)}s` }} />)}</div>}
      {weather === 'fog' && <><div className="gm-fog" /><div className="gm-fog b" /></>}
      {weather === 'storm' && <div className="gm-flash" />}
      {air && <Drift kind={air} />}
    </div>
  );
}

/** The light a lamp gives off after dark, drawn over the darkened map. */
export function Glow({ kind }) {
  const [w, h] = DECOR[kind].box, spots = LIT[kind];
  const mid = spots.reduce((s, l) => s + l[0], 0) / spots.length, wide = Math.max(24, ...spots.map((l) => Math.abs(l[0] - mid) + 20));
  return (
    <svg className="decor-art" viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <ellipse cx={mid} cy={h - 3} rx={wide * 1.25} ry={wide * 0.34} fill={spots[0][3]} opacity=".16" /><ellipse cx={mid} cy={h - 3} rx={wide * 0.8} ry={wide * 0.2} fill={spots[0][3]} opacity=".16" />
      {spots.map(([x, y, r, c], i) => <g key={i} className="lit" style={{ '--w': `${-((i * 0.7) % 3)}s` }}><circle cx={x} cy={y} r={r * 4} fill={c} opacity=".1" /><circle cx={x} cy={y} r={r * 2.3} fill={c} opacity=".24" /><circle cx={x} cy={y} r={r} fill={mix(c, '#fffbe6', 0.5)} opacity=".93" /></g>)}
    </svg>
  );
}
