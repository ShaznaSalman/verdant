import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Empty, Spinner } from '../components/ui.jsx';

export default function Join() {
  const { code } = useParams();
  const { refreshGardens, setGardenId, toast } = useApp();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  useEffect(() => {
    api('/gardens/join', { method: 'POST', body: { code } })
      .then(async ({ garden }) => { await refreshGardens(); setGardenId(garden.id); toast(`Welcome to ${garden.name}`); navigate('/', { replace: true }); })
      .catch((e) => setError(e.message));
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page">
      <div className="card pad-lg">
        {error ? <Empty art="rose" title="Couldn’t join" action={<Link to="/welcome" className="btn">Enter a code</Link>}>{error}</Empty>
          : <div className="empty"><Spinner /><p>Joining the garden…</p></div>}
      </div>
    </div>
  );
}
