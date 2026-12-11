// The saved places in the current garden.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp } from '../state.jsx';

export function useSpots() {
  const { garden, version } = useApp();
  const [spots, setSpots] = useState(null);
  const load = useCallback(() => (garden ? api(`/gardens/${garden.id}/spots`).then((d) => setSpots(d.spots)).catch(() => setSpots((s) => s || [])) : null), [garden?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, version]);
  return { spots, setSpots, load };
}

export const VERDICT = { great: ['Great spot!', '#3f8a4c'], good: ['Good spot', '#5f9440'], fair: ['Needs a few changes', '#b56a00'], poor: ['Not a good fit', '#c23a44'] };
