import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCheck, Droplets, CloudSun, Users, Bell, TrendingUp } from 'lucide-react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Empty } from '../components/ui.jsx';
import { ago } from '../lib/util.js';

const ICON = { task: Droplets, weather: CloudSun, member: Users, recap: TrendingUp };

export default function Inbox() {
  const { refreshUnread } = useApp();
  const [items, setItems] = useState(null);
  const load = () => api('/notifications').then((d) => setItems(d.items));
  useEffect(() => { load(); }, []);
  const readAll = async () => { await api('/notifications/read', { method: 'POST', body: {} }); load(); refreshUnread(); };
  const open = (n) => { if (!n.read_at) api('/notifications/read', { method: 'POST', body: { ids: [n.id] } }).then(refreshUnread); };
  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Notifications</h1><p className="sub">Reminders, weather alerts and garden news</p></div>
        {items?.some((n) => !n.read_at) && <button className="btn ghost" onClick={readAll}><CheckCheck /> Mark all read</button>}
      </div>
      <div className="card" style={{ padding: 8 }}>
        {items === null ? <div className="skeleton" style={{ height: 200 }} />
          : items.length ? items.map((n) => {
            const I = ICON[n.kind] || Bell;
            return (
              <Link key={n.id} to={n.url || '/'} onClick={() => open(n)} className={`notif ${n.read_at ? '' : 'unread'}`}>
                <span className="n-ico"><I size={18} /></span>
                <div className="spacer"><b>{n.title}</b><p className="small" style={{ color: 'var(--ink-2)', whiteSpace: 'pre-line' }}>{n.body}</p></div>
                <span className="tiny muted" style={{ whiteSpace: 'nowrap' }}>{ago(n.created_at)}</span>
              </Link>
            );
          }) : <Empty art="tulip" title="All quiet">Care reminders and weather alerts will show up here.</Empty>}
      </div>
    </div>
  );
}
