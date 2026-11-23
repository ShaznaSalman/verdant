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

