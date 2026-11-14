import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Share2, Copy, RefreshCw, LogOut, Trash2, Crown, TrendingUp, CalendarDays, ArrowRight } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { LocationPicker, Sheet, Spinner } from '../components/ui.jsx';
import { PickCards } from '../components/Spots.jsx';
import { PlaceArt, SoilArt, SunArt, PinArt, SignArt, SOIL, SUN } from '../components/Places.jsx';
import { SETTINGS, SOIL_TYPES, cx } from '../lib/util.js';

const TYPE_ART = { outdoor: 'bed', balcony: 'patio', indoor: 'indoor', greenhouse: 'greenhouse', mixed: 'lawn' };
const TYPE_NOTE = { outdoor: 'In the ground', balcony: 'Pots outside', indoor: 'Windowsills and rooms', greenhouse: 'Warm, under glass', mixed: 'Indoors and out' };

/** Pick the soil by how it looks, with what the soil map says about the area on top. */
function SoilSheet({ g, onPick }) {
  const [found, setFound] = useState(g.lat == null ? null : undefined);
  useEffect(() => { if (g.lat != null) api(`/soil?lat=${g.lat}&lon=${g.lon}`).then((d) => setFound(d.soil)).catch(() => setFound(null)); }, [g.lat, g.lon]);
  return (
    <div className="stack-lg">
      {found === undefined && <p className="row small"><Spinner /> Looking up the soil around you…</p>}
      {found && (
        <div className="soil-found">
          <p><b>Around you: {found.texture.toLowerCase()}</b>{found.ph ? `, pH ${found.ph}` : ''}</p>
          <div className="soil-bar" role="img" aria-label={`Clay ${found.clay}%, sand ${found.sand}%, silt ${found.silt}%`}>{[['Clay', found.clay, '#8f3f2a', '#fff'], ['Sand', found.sand, '#e6c07a', '#2a1a1c'], ['Silt', found.silt, '#6f5a4a', '#fff']].map(([n, v, c, ink]) => <i key={n} style={{ flexGrow: v, background: c, color: ink }}>{n} {v}%</i>)}</div>
          <p className="small muted">From soil maps. Pots and raised beds are often different, so pick what you really have.</p>
        </div>
      )}
      <PickCards value={g.soil_type} onPick={(t) => onPick({ soil_type: t, soil: found?.type === t ? found : null })} options={SOIL_TYPES.map((t) => ({ id: t, label: SOIL[t].label, hint: SOIL[t].feel, art: <SoilArt type={t} /> }))} />
    </div>
  );
}

export default function Garden() {
  const { garden, user, refreshGardens, toast } = useApp();
  const navigate = useNavigate();
  const [members, setMembers] = useState([]);
  const [g, setG] = useState(null);
  const [open, setOpen] = useState(null); // which card is being changed
  useEffect(() => {
    api(`/gardens/${garden.id}`).then((d) => { setMembers(d.members); setG(d.garden); }).catch(() => {});
  }, [garden.id]);
  if (!g) return <div className="page"><div className="skeleton" style={{ height: 300 }} /></div>;
  const owner = g.role === 'owner';
  const link = `${location.origin}/join/${g.invite_code}`;
  const patch = (p) => setG((cur) => ({ ...cur, ...p }));

  // Every choice is saved the moment it is made.
  const put = async (body, close = true) => {
    const before = g;
    patch(body); if (close) setOpen(null);
    try { const { garden: ng } = await api(`/gardens/${g.id}`, { method: 'PATCH', body }); setG((cur) => ({ ...cur, ...ng })); await refreshGardens(); toast('Saved'); }
    catch (e) { setG(before); toast(e.message, 'error'); }
  };
  const sun = SUN.find((s) => s.id === g.sun_exposure), soil = SOIL[g.soil_type];
  const facts = [
    { id: 'setting', label: 'Type', value: SETTINGS.find((s) => s.id === g.setting)?.label, note: TYPE_NOTE[g.setting], art: <PlaceArt kind={TYPE_ART[g.setting] || 'bed'} /> },
    { id: 'place', label: 'Location', value: g.location_name?.split(',')[0], note: g.lat == null ? 'Needed for weather' : g.location_name?.split(',').slice(1).join(',').trim() || 'Weather is on', art: <PinArt empty={g.lat == null} /> },
    { id: 'soil', label: 'Soil', value: soil?.label || g.soil_type, note: g.soil?.ph ? `${soil?.feel || 'Mapped soil'} · pH ${g.soil.ph}` : soil?.feel || 'Tap to choose', art: <SoilArt type={g.soil_type} /> },
    { id: 'sun', label: 'Sunlight', value: sun?.label || g.sun_exposure, note: sun?.hint || 'Tap to choose', art: <SunArt id={g.sun_exposure} /> },
    { id: 'name', label: 'Name', value: g.name, note: owner ? 'Tap to rename' : 'Set by the owner', art: <SignArt />, locked: !owner },
  ];
  const share = async () => {
    const text = `Help me look after "${g.name}" on Verdant. Join with code ${g.invite_code}`;
    if (navigator.share) { try { await navigator.share({ title: 'Join my garden', text, url: link }); return; } catch { /* cancelled */ } }
    await navigator.clipboard.writeText(`${text}: ${link}`); toast('Invite link copied');
  };
  const resetCode = async () => { const { garden: ng } = await api(`/gardens/${g.id}/invite/reset`, { method: 'POST' }); setG({ ...g, invite_code: ng.invite_code }); toast('New invite code made. The old one no longer works.'); };
  const removeMember = async (m) => {
    if (!confirm(m.id === user.id ? `Leave ${g.name}?` : `Remove ${m.name} from ${g.name}?`)) return;
    await api(`/gardens/${g.id}/members/${m.id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'));
    if (m.id === user.id) { await refreshGardens(); navigate('/'); } else setMembers(members.filter((x) => x.id !== m.id));
  };
  const removeGarden = async () => {
    if (!confirm(`Delete ${g.name} with all its plants and journals for everyone? This can't be undone.`)) return;
    await api(`/gardens/${g.id}`, { method: 'DELETE' });
    await refreshGardens(); toast('Garden deleted'); navigate('/');
  };

