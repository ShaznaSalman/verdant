import { useState, useEffect } from 'react';
import { Routes, Route, NavLink, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Home as HomeIcon, Leaf, MessageCircle, Plus, ScanSearch, MapPinned, PencilLine, Bell, Users, UserRound, CalendarDays, Sprout, Palette, TrendingUp, Settings as SettingsIcon, Map as MapIcon } from 'lucide-react';
import { useApp } from './state.jsx';
import { GardenSwitcher, Sheet } from './components/ui.jsx';
import { PlantArt } from './components/PlantArt.jsx';
import { GouacheDefs, Corner, Drift, PageVines, JungleFoot, SideScene } from './components/Scene.jsx';
import ThemePicker from './components/ThemePicker.jsx';
import { themeOf } from './lib/themes.js';
import FernBuddy from './components/FernBuddy.jsx';
import AddPlantSheet from './components/AddPlantSheet.jsx';
import UpgradeSheet from './components/UpgradeSheet.jsx';
import Auth from './pages/Auth.jsx';
import Welcome from './pages/Welcome.jsx';
import Home from './pages/Home.jsx';
import Plants from './pages/Plants.jsx';
import PlantDetail from './pages/PlantDetail.jsx';
import Identify from './pages/Identify.jsx';
import SpotCheck from './pages/SpotCheck.jsx';
import Chat from './pages/Chat.jsx';
import Garden from './pages/Garden.jsx';
import Settings from './pages/Settings.jsx';
import Inbox from './pages/Inbox.jsx';
import Join from './pages/Join.jsx';
import Progress from './pages/Progress.jsx';
import Calendar from './pages/Calendar.jsx';
import GardenMap from './pages/GardenMap.jsx';
import Seeds from './pages/Seeds.jsx';

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.kind === 'error' ? 'error' : ''}`}>{t.message}</div>)}
    </div>
  );
}

function BellButton({ label }) {
  const { unread } = useApp();
  return (
    <Link to="/inbox" className={`${label ? 'bell-pill' : 'icon-btn'} bell ${unread ? 'ringing' : ''}`} title="Notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
      <Bell />{label && <span>Notifications</span>}
      {unread > 0 && <span className="dot-badge">{unread > 9 ? '9+' : unread}</span>}
    </Link>
  );
}

const NAV = [
  { to: '/', label: 'Today', icon: HomeIcon, end: true },
  { to: '/plants', label: 'Plants', icon: Leaf },
  { to: '/chat', label: 'Ask Fern', icon: MessageCircle },
  { to: '/garden', label: 'Garden', icon: Users },
];

// Everything else: in the sidebar on a computer, in the + menu on a phone. One list, so neither can miss a page.
const MORE = [
  { to: '/map', label: 'Garden map', icon: MapIcon },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/seeds', label: 'Seeds', icon: Sprout },
  { to: '/calendar', label: 'Sowing calendar', icon: CalendarDays },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

// The strip across the top of every page: guest notice on the left, notifications on the right.
function HeaderBar({ onLooks }) {
  const { user, garden } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={`banner guest-bar ${user?.guest ? '' : 'plain'}`}>
        {user?.guest ? (
          <>
            <UserRound size={20} />
            <span className="small">You&rsquo;re trying Verdant as a guest. Guest gardens are deleted after 7 days.</span>
            <button className="btn sm" onClick={() => setOpen(true)}>Save it</button>
          </>
        ) : <span className="small">{garden?.name}</span>}
        <button className="bell-pill theme-pill" onClick={onLooks}><Palette /> Theme</button>
        <BellButton label />
      </div>
      {open && <UpgradeSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function Layout({ children }) {
  const { theme } = useApp();
  const [menu, setMenu] = useState(false);
  const [adding, setAdding] = useState(false);
  const [looks, setLooks] = useState(false);
  const loc = useLocation();
  useEffect(() => setMenu(false), [loc.pathname]);
  const actions = (
    <>
      <Link to="/identify"><span className="am-ico"><ScanSearch /></span><span>Identify a plant<small>Snap a photo, get its name and care</small></span></Link>
      <Link to="/spot"><span className="am-ico"><MapPinned /></span><span>Check a spot<small>Is this place right for it?</small></span></Link>
      <button onClick={() => { setMenu(false); setAdding(true); }}><span className="am-ico"><PencilLine /></span><span>Add by name<small>Already know what it is</small></span></button>
      <div className="am-grid">
        {MORE.map(({ to, label, icon: I }) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')} onClick={() => setMenu(false)}><I size={24} />{label}</NavLink>)}
        <button onClick={() => { setMenu(false); setLooks(true); }}><Palette size={24} />Theme</button>
      </div>
    </>
  );
  return (
    <div className="app">
      <aside className="sidebar">
        <SideScene />
        <div className="side-top"><Link to="/" className="brand">Verdant</Link></div>
        {NAV.map(({ to, label, icon: I, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>{label}</NavLink>)}
        {MORE.map(({ to, label }) => <NavLink key={to} to={to} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`}>{label}</NavLink>)}
        <div className="side-actions">
          <Link to="/identify" className="btn"><ScanSearch /> Identify a plant</Link>
          <Link to="/spot" className="btn soft"><MapPinned /> Check a spot</Link>
          <button className="btn ghost" onClick={() => setAdding(true)}><Plus /> Add by name</button>
        </div>
        <div className="side-jungle" aria-hidden><Corner left={{ left: -70, width: 290 }} right={{ left: 96, width: 200 }} /></div>
        <div className="side-foot row between">
          <GardenSwitcher />
        </div>
      </aside>
      <main className="main">
        <div className="topbar mobile-only">
          <Link to="/" className="brand">Verdant</Link>
          <div className="row"><GardenSwitcher /><button className="icon-btn" onClick={() => setLooks(true)} title="Theme" aria-label="Theme"><Palette /></button><BellButton /></div>
        </div>
        <HeaderBar onLooks={() => setLooks(true)} />
        <Drift kind={themeOf(theme).drift} page />
        <PageVines />
        {children}
        <JungleFoot night={loc.pathname === '/progress'} />
      </main>
      <nav className="bottom-nav" aria-label="Main">
        {NAV.slice(0, 2).map(({ to, label, icon: I, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><I /> {label}</NavLink>)}
        <button className={`fab ${menu ? 'open' : ''}`} onClick={() => setMenu((m) => !m)} aria-label="Menu: add a plant, and every other page" aria-expanded={menu}><Plus size={28} /></button>
        {NAV.slice(2).map(({ to, label, icon: I }) => <NavLink key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><I /> {label}</NavLink>)}
      </nav>
      <FernBuddy />
      {menu && <div className="overlay" style={{ zIndex: 41 }} onClick={() => setMenu(false)} />}
      {menu && <div className="action-menu">{actions}<div className="am-jungle" aria-hidden><Corner left={{ left: -60, width: 210 }} right={{ right: -44, width: 180 }} /></div></div>}
      {looks && <Sheet title="Pick a theme" onClose={() => setLooks(false)} wide><ThemePicker /></Sheet>}
      {adding && <AddPlantSheet onClose={() => setAdding(false)} />}
      <Toasts />
    </div>
  );
}

export default function App() {
  return <><GouacheDefs /><Routed /></>;
}

function Routed() {
  const { user, gardens } = useApp();
  const loc = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Remember an invite link opened while signed out.
    const m = loc.pathname.match(/^\/join\/([A-Za-z0-9]+)/);
    if (m && !user) sessionStorage.setItem('verdant.join', m[1]);
  }, [loc.pathname, user]);
  useEffect(() => {
    const code = sessionStorage.getItem('verdant.join');
    if (user && code && !loc.pathname.startsWith('/join')) { sessionStorage.removeItem('verdant.join'); navigate(`/join/${code}`); }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (user === undefined) return <div className="auth-wrap"><div className="auth-art"><PlantArt kind="sprout" /></div></div>;
  if (!user) return <><Auth /><Toasts /></>;
  if (gardens === null) return <div className="auth-wrap"><div className="auth-art"><PlantArt kind="sprout" /></div></div>;
  if (!gardens.length && !loc.pathname.startsWith('/join')) return <><Welcome first /><Toasts /></>;

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/plants" element={<Plants />} />
        <Route path="/plants/:id" element={<PlantDetail />} />
        <Route path="/identify" element={<Identify />} />
        <Route path="/spot" element={<SpotCheck />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/chat/:threadId" element={<Chat />} />
        <Route path="/garden" element={<Garden />} />
        <Route path="/map" element={<GardenMap />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/seeds" element={<Seeds />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
