import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Sheet, Spinner } from './ui.jsx';

/** Turns a guest session into a real account, keeping the garden. */
export default function UpgradeSheet({ onClose }) {
  const { setUser, toast } = useApp();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user } = await api('/auth/upgrade', { method: 'POST', body: f });
      setUser(user); toast('Account created. Your garden is saved'); onClose();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title="Save your garden" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <p className="small muted">Create an account to keep everything you&rsquo;ve added, get reminders on all your devices and share your garden. Guest gardens are deleted after 7 days.</p>
        <label className="field"><span>Your name</span><input className="input" value={f.name} onChange={set('name')} autoComplete="name" required autoFocus /></label>
        <label className="field"><span>Email</span><input className="input" type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></label>
        <label className="field"><span>Password</span><input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={8} required placeholder="At least 8 characters" /></label>
        <button className="btn lg block" disabled={busy}>{busy ? <Spinner /> : 'Create account'}</button>
      </form>
    </Sheet>
  );
}
