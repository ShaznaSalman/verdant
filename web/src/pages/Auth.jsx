import { useState } from 'react';
import { ArrowRight, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { Backdrop } from '../components/Scene.jsx';
import { PlantArt } from '../components/PlantArt.jsx';
import { useApp } from '../state.jsx';
import { Spinner } from '../components/ui.jsx';

export default function Auth() {
  const { setUser, toast } = useApp();
  const [mode, setMode] = useState('register');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user } = await api(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: form });
      setUser(user);
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  };
  const guest = async () => {
    setBusy(true);
    try { const { user } = await api('/auth/guest', { method: 'POST' }); setUser(user); }
    catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <div className="auth-split">
      <div className="auth-scene">
        <Backdrop day={false} />
        <div className="words">
          <h1>Verdant</h1>
          <p>Photograph a plant to learn its name, then keep it alive with reminders that follow the weather.</p>
        </div>
        <div className="auth-row" aria-hidden>{['leafpot', 'sunflower', 'prayer', 'cactus', 'hibiscus', 'monstera'].map((k, i) => <span key={k} style={{ '--i': i }}><PlantArt kind={k} seed={`pot${i * 5}`} /></span>)}</div>
        <div className="ledge" aria-hidden />
      </div>
      <div className="auth-form"><div className="stack-lg">
        <form className="stack" onSubmit={submit}>
          <div className="segmented">
            <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>Create account</button>
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Sign in</button>
          </div>
          {mode === 'register' && (
            <label className="field"><span>Your name</span><input className="input" value={form.name} onChange={set('name')} autoComplete="name" required placeholder="Alex" /></label>
          )}
          <label className="field"><span>Email</span><input className="input" type="email" value={form.email} onChange={set('email')} autoComplete="email" required placeholder="you@example.com" /></label>
          <label className="field"><span>Password</span><input className="input" type="password" value={form.password} onChange={set('password')} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={mode === 'register' ? 8 : undefined} placeholder={mode === 'register' ? 'At least 8 characters' : ''} /></label>
          <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : <>{mode === 'register' ? 'Start growing' : 'Sign in'} <ArrowRight /></>}</button>
        </form>
        <div className="row" style={{ gap: 12 }}><hr className="divider spacer" /><span className="small muted bold">or</span><hr className="divider spacer" /></div>
        <button type="button" className="btn ghost lg block" onClick={guest} disabled={busy}><UserRound /> Continue as guest</button>
        <p className="center tiny muted">Try it with a sample garden. No email needed. You can save it as an account later.</p>
        <p className="center small muted">Got an invite link? Sign in or create an account and you&rsquo;ll join the garden straight away.</p>
      </div></div>
    </div>
  );
}
