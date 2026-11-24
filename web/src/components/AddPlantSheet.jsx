import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { CatMark } from './PlantArt.jsx';
import { api, uploadPhotos } from '../lib/api.js';
import { useApp } from '../state.jsx';
import { Sheet, PhotoPicker, Spinner, Toggle } from './ui.jsx';
import { SpotField } from './Spots.jsx';
import { CATEGORIES, CATEGORY_META, cx } from '../lib/util.js';

/** Add a plant by name. Fern fills in the care profile. */
export default function AddPlantSheet({ onClose }) {
  const { garden, toast, bump } = useApp();
  const navigate = useNavigate();
  const [f, setF] = useState({ common_name: '', nickname: '', category: '', spot: '', indoor: garden?.setting === 'indoor' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const photo = files.length ? (await uploadPhotos(files))[0] : null;
      const body = { ...f, nickname: f.nickname || f.common_name, photo, autoProfile: true };
      if (!body.category) delete body.category;
      const { plant } = await api(`/gardens/${garden.id}/plants`, { method: 'POST', body });
      toast(`${plant.nickname} joined your garden`);
      bump();
      onClose();
      navigate(`/plants/${plant.id}`);
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };
  return (
    <Sheet title="Add a plant" onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <label className="field"><span>What is it?</span><input className="input" required value={f.common_name} onChange={set('common_name')} placeholder="e.g. Cherry tomato, Monstera, Basil" autoFocus /></label>
        <label className="field"><span>Nickname <small>(optional)</small></span><input className="input" value={f.nickname} onChange={set('nickname')} placeholder="e.g. Big Tom" /></label>
        <div className="field"><span>Category <small>(Fern can guess)</small></span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {CATEGORIES.map((c) => <button type="button" key={c} className={cx('chip', f.category === c && 'on')} onClick={() => setF({ ...f, category: f.category === c ? '' : c })}><CatMark c={c} /> {CATEGORY_META[c].one}</button>)}
          </div>
        </div>
        <SpotField value={f.spot} onChange={(spot) => setF({ ...f, spot })} />
        <div className="row between"><span className="bold small">Grows indoors</span><Toggle checked={f.indoor} onChange={(v) => setF({ ...f, indoor: v })} label="Grows indoors" /></div>
        <div className="field"><span>Photo <small>(optional)</small></span><PhotoPicker files={files} setFiles={setFiles} max={1} hint="A photo makes the plant easy to spot in your list." /></div>
        <button className="btn lg block" disabled={busy}>{busy ? <><Spinner /> Fern is writing its care guide…</> : <><Sparkles /> Add plant</>}</button>
      </form>
    </Sheet>
  );
}
