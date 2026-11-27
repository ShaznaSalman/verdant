import { useState } from 'react';
import { api } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { LocationPicker, Sheet, Spinner } from './ui.jsx';

/** Pick a town and it's saved. No form to submit afterwards. */
export default function LocationSheet({ onClose }) {
  const { garden, refreshGardens, toast } = useApp();
  const [saving, setSaving] = useState(null);
  const save = async (loc) => {
    setSaving(loc.location_name);
    try {
      await api(`/gardens/${garden.id}`, { method: 'PATCH', body: loc });
      await refreshGardens();
      toast(`Location set to ${loc.location_name.split(',')[0]}`);
      onClose();
    } catch (e) { toast(e.message, 'error'); setSaving(null); }
  };
  return (
    <Sheet title="Where is your garden?" onClose={onClose}>
      <div className="stack" style={{ minHeight: 250 }}>
        <p className="small muted">Your local weather, soil and sowing dates come from this. Type your town and tap it in the list.</p>
        {saving ? <p className="row"><Spinner /> Setting up {saving}…</p> : <LocationPicker value={garden} onChange={save} autoFocus />}
      </div>
    </Sheet>
  );
}
