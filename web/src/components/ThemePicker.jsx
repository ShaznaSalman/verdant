// Little painted previews of every theme. Tapping one changes the whole app straight away.
import { Check } from 'lucide-react';
import { useApp } from '../state.jsx';
import { THEMES, sceneOf } from '../lib/themes.js';
import { Clump, Hang, Land } from './Scene.jsx';

export default function ThemePicker() {
  const { theme, setTheme } = useApp();
  return (
    <div className="themes" role="group" aria-label="Theme">
      {Object.entries(THEMES).map(([key, t]) => {
        const s = sceneOf(key, !!t.day), kind = t.hang === 'mixed' ? 'vine' : t.hang, on = theme === key || (key === 'jungle' && !THEMES[theme]);
        return (
          <button key={key} type="button" className={`theme-card ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setTheme(key)} style={{ '--c-sky': s.base, '--c-surf': t.night.surf, '--c-sun': t.day ? t.sun : '#f6dfae' }}>
            <span className="theme-pic" aria-hidden>
              <span className="moon" />
              <Land kind={t.land} c={s.far} />
              <Clump f={t.foot[0]} kind={t.clumps[0]} accents={t.foot.slice(2)} style={{ left: -22, width: 112 }} />
              <Clump f={t.foot[2]} kind={t.clumps[2] === 'pine' ? 'blade' : t.clumps[2]} accents={t.foot.slice(2)} style={{ right: -16, width: 96 }} />
              <Hang kind={kind} f={t.vines[0]} n={3} bloom={t.bloom} style={{ left: '30%', width: 34 }} />
            </span>
            <b>{t.name}</b><small>{t.blurb}</small>
            {on && <span className="theme-tick"><Check strokeWidth={3} /></span>}
          </button>
        );
      })}
    </div>
  );
}
