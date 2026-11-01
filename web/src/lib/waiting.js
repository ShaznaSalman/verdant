// Plants that were identified from a photo but not added to the garden yet.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp } from '../state.jsx';

const KEY = 'verdant.notmine';
const dismissed = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const species = (r) => (r.scientific_name || r.common_name || '').toLowerCase();

/** Adds an identified plant, with its photo and care guide. `extra` overrides nickname, spot, category or indoor. */
export async function plantIdentified(garden, item, extra = {}) {
  const { common_name, scientific_name, family, category, alternatives, is_plant, confidence, health_observation, photo_tip, sources, reference_images, care_match, ...profile } = item.result;
  const { plant } = await api(`/gardens/${garden.id}/plants`, {
    method: 'POST',
    body: { nickname: common_name, category, indoor: garden.setting === 'indoor' || category === 'houseplant', ...extra, common_name, scientific_name, photo: item.photos?.[0], profile: { ...profile, family }, identificationId: item.id },
  });
  return plant;
}

/** One entry per species, newest first, leaving out anything already growing here or dismissed. */
export function useWaiting(garden, plants) {
  const { toast, bump, version } = useApp();
  const [items, setItems] = useState([]);
  const [hidden, setHidden] = useState(dismissed);
  const [adding, setAdding] = useState(null);
  useEffect(() => { api('/ai/history?kind=identify').then((d) => setItems(d.items)).catch(() => {}); }, [garden?.id, version]);
  const seen = new Set((plants || []).map(species));
  const waiting = !plants ? [] : items.filter((i) => {
    const s = species(i.result);
    if (i.plant_id) { seen.add(s); return false; }
    if (!i.result.is_plant || i.garden_id !== garden?.id || !s || seen.has(s) || hidden.includes(i.id)) return false;
    seen.add(s);
    return true;
  }).slice(0, 4);
  const add = useCallback(async (item) => {
    setAdding(item.id);
    try { const p = await plantIdentified(garden, item); toast(`${p.nickname} is in your garden, reminders are set`); bump(); }
    catch (e) { toast(e.message, 'error'); }
    setAdding(null);
  }, [garden, toast, bump]);
  const dismiss = (item) => setHidden((h) => {
    // Hide every photo of the same species, or an older one would pop up in its place.
    const next = [...h, ...items.filter((i) => species(i.result) === species(item.result)).map((i) => i.id)].slice(-200);
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  });
  return { waiting, add, adding, dismiss };
}
