// The only file that knows where data is saved. Today it is this phone (localStorage).
// If accounts and sync arrive later, this is the file that changes.
import { useEffect, useState } from '../vendor/preact-htm.js';
import { STARTER_ROUTINES } from './exercises.js';
import { STARTER_MOMENTS } from './meals.js';

const KEY = 'flor.data';

export const DEFAULTS = {
  version: 1,
  settings: { weeklyGoal: 3, rest: 60, sound: true },
  routines: STARTER_ROUTINES,
  customExercises: [],
  workouts: [], // newest first
  meals: [], // newest first
  moments: STARTER_MOMENTS,
  active: null, // the workout in progress
};

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const saved = JSON.parse(raw);
    return { ...DEFAULTS, ...saved, settings: { ...DEFAULTS.settings, ...saved.settings } };
  } catch (error) {
    console.error('Could not read the saved data', error);
    // Keep the unreadable data aside instead of overwriting it.
    try { if (raw) localStorage.setItem(`${KEY}.unreadable`, raw); } catch { /* storage is blocked */ }
    return DEFAULTS;
  }
}

let state = load();
let saveFailed = false;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export const getState = () => state;
export const didSaveFail = () => saveFailed;

/** Every change goes through here: update((state) => newState). It saves right away, so closing the app loses nothing. */
export function update(change) {
  state = change(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch (error) {
    console.error('Could not save', error);
    saveFailed = true;
  }
  notify();
}

/** Redraws the component whenever the data changes. */
export function useStore() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const listener = () => redraw((n) => n + 1);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  return state;
}

// Another tab changed the data: take its version so that this one does not overwrite it.
addEventListener('storage', (event) => {
  if (event.key === KEY) { state = load(); notify(); }
});

// randomUUID only exists on https and localhost.
export const newId = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
