// Small pieces shared by several screens.
import { html, useEffect, useRef, useState } from '../vendor/preact-htm.js';
import { KINDS } from './exercises.js';
import { allExercises, dayKey, plain } from './logic.js';
import { getState, newId, update } from './store.js';

/* ---------- Navigation ---------- */

export const go = (screen) => { location.hash = screen; };

/** Today's day key. iOS keeps the app open for days, so it is checked again every time the app comes back. */
export function useToday() {
  const [today, setToday] = useState(() => dayKey(Date.now()));
  useEffect(() => {
    const check = () => setToday(dayKey(Date.now()));
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  return today;
}

/* ---------- Icons ---------- */

const PATHS = {
  check: 'M5 12.5l5 5L19.5 7',
  plus: 'M12 5v14M5 12h14',
  down: 'M5 9l7 7 7-7',
  up: 'M5 15l7-7 7 7',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  food: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 10h4',
  settings: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  heart: 'M12 20.5C6 16.5 3.5 13 3.5 9.3A4.6 4.6 0 0 1 12 6.8A4.6 4.6 0 0 1 20.5 9.3C20.5 13 18 16.5 12 20.5z',
  bars: 'M5 20v-7M12 20V5M19 20V9',
};
export const Icon = ({ name, size = 24, width = 2.2 }) => html`
  <svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width=${width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${PATHS[name]} /></svg>`;
export const PlayIcon = () => html`
  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a1 1 0 0 0 1.5.8l11-6.8a1 1 0 0 0 0-1.6l-11-6.8A1 1 0 0 0 8 5.2z" /></svg>`;

/* ---------- Weekly flower ---------- */

/** At least 5 petals, and always a multiple of the goal, so each workout fills whole petals. */
export function Flower({ done, goal }) {
  const perWorkout = Math.ceil(5 / goal);
  const petals = goal * perWorkout;
  const width = petals > 7 ? 52 : petals > 6 ? 58 : 66;
  return html`
    <div class="flower" role="img" aria-label=${`Flor de la semana: ${done} de ${goal} días de entreno`}>
      ${Array.from({ length: petals }, (_, i) => html`
        <div key=${i} class=${i < done * perWorkout ? 'petal full' : 'petal'}
          style=${{ width: `${width}px`, marginLeft: `${-width / 2}px`, transform: `rotate(${(i * 360) / petals}deg)` }} />`)}
      <div class="flower-center">${done}/${goal}</div>
    </div>`;
}

/* ---------- Days of the week ---------- */

export const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** One circle per day, ticked when there was a workout. `today` is the position of today, or -1 in other weeks. */
export const TrainedWeek = ({ days, today = -1 }) => html`
  <div class="week">
    ${days.map((on, i) => html`
      <div key=${i} class=${`${on ? 'on' : ''} ${i === today ? 'today' : ''}`} role="img" aria-label=${`${DAYS[i]}: ${on ? 'entrenado' : 'sin entreno'}`}><span>${on && html`<${Icon} name="check" size=${16} width=${3.5} />`}</span>${LETTERS[i]}</div>`)}
  </div>`;

/* ---------- Buttons, choices and sheets ---------- */

export const Chips = ({ label, options, value, onPick }) => html`
  <div class="chips" role="group" aria-label=${label}>
    ${options.map(([id, name]) => html`<button type="button" key=${id} class="chip" aria-pressed=${id === value} onClick=${() => onPick(id)}>${name}</button>`)}
  </div>`;

export const Stepper = ({ label, value, min, max, onChange }) => html`
  <div class="stepper" role="group" aria-label=${label}>
    <button type="button" aria-label=${`Menos: ${label}`} disabled=${value <= min} onClick=${() => onChange(value - 1)}>−</button>
    <output>${value}</output>
    <button type="button" aria-label=${`Más: ${label}`} disabled=${value >= max} onClick=${() => onChange(value + 1)}>+</button>
  </div>`;

/** Asks for a second tap before doing something that cannot be undone. */
export function ConfirmButton({ children, confirm, onConfirm, skip = false, ...rest }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return undefined;
    const timer = setTimeout(() => setAsking(false), 4000);
    return () => clearTimeout(timer);
  }, [asking]);
  const click = () => {
    if (!asking && !skip) { setAsking(true); return; }
    setAsking(false);
    onConfirm();
  };
  return html`<button type="button" ...${rest} onClick=${click}>${asking ? confirm : children}</button>`;
}

/** Bottom sheet. <dialog> keeps the keyboard focus inside and closes with Escape. */
export function Sheet({ title, onClose, keepOpen = false, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  return html`
    <dialog ref=${ref} class="sheet" aria-label=${title}
      onCancel=${(e) => { e.preventDefault(); onClose(); }}
      onClick=${(e) => { if (e.target === ref.current && !keepOpen) onClose(); }}>
      <div class="sheet-body">
        <div class="row"><h2>${title}</h2><button type="button" class="link" onClick=${onClose}>Cerrar</button></div>
        ${children}
      </div>
    </dialog>`;
}

/* ---------- Short messages ---------- */

let showToast = () => {};
export const toast = (text) => showToast(text);
export function Toast() {
  const [message, setMessage] = useState(null);
  useEffect(() => {
    showToast = (text) => setMessage({ text });
    const clear = () => setMessage(null);
    addEventListener('hashchange', clear);
    return () => removeEventListener('hashchange', clear);
  }, []);
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [message]);
  return html`<div role="status" class="toast-area">${message && html`<div class="toast pop">${message.text}</div>`}</div>`;
}

/* ---------- Sound ---------- */

let audio = null;
/** Soft two-note chime. iOS only allows sound after a tap, and marking a set is one. */
export function chime(frequency) {
  if (!getState().settings.sound) return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') audio.resume().catch(() => {});
    [1, 1.5].forEach((ratio, i) => {
      const at = audio.currentTime + i * 0.09, tone = audio.createOscillator(), volume = audio.createGain();
      tone.frequency.value = frequency * ratio;
      volume.gain.setValueAtTime(0.1, at);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
      tone.connect(volume).connect(audio.destination);
      tone.start(at);
      tone.stop(at + 0.45);
    });
  } catch { /* no sound on this device */ }
}

/* ---------- Choosing and creating exercises ---------- */

/** Fields to create an exercise, or to rename it. The kind is fixed once created, because history depends on it. */
export function ExerciseForm({ exercise, place = 'Casa', cta, onSaved }) {
  const [form, setForm] = useState(exercise ?? { name: '', place, kind: place === 'Piscina' ? 'swim' : 'reps' });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const name = form.name.trim();
  const save = (event) => {
    event.preventDefault();
    if (!name) return;
    const saved = { ...form, name, id: form.id ?? newId(), updatedAt: Date.now() };
    update((s) => ({ ...s, customExercises: exercise ? s.customExercises.map((e) => (e.id === saved.id ? saved : e)) : [...s.customExercises, saved] }));
    onSaved(saved);
  };
  return html`
    <form class="stack" onSubmit=${save}>
      <label class="field">Nombre<input id="exercise-name" value=${form.name} maxlength="60" autocomplete="off" placeholder="Bailar, yoga, comba…" onInput=${(e) => set({ name: e.target.value })} /></label>
      <div class="field">¿Dónde?<${Chips} label="Lugar" options=${[['Casa', 'Casa'], ['Piscina', 'Piscina'], ['Aire libre', 'Aire libre']]} value=${form.place} onPick=${(v) => set({ place: v })} /></div>
      ${!exercise && html`<div class="field">¿Qué quieres apuntar?<${Chips} label="Medida" options=${Object.entries(KINDS).map(([id, k]) => [id, k.name])} value=${form.kind} onPick=${(v) => set({ kind: v })} /></div>`}
      <button class="primary" disabled=${!name}>${cta}</button>
    </form>`;
}

/** Search list plus "create your own". Used by the session and by the routine editor. */
export function ExercisePicker({ used, onPick }) {
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('Todos');
  const [creating, setCreating] = useState(false);
  const state = getState();
  if (creating) return html`<${ExerciseForm} place=${place === 'Piscina' ? 'Piscina' : 'Casa'} cta="Crear y añadir" onSaved=${onPick} />`;
  const mine = new Set(state.customExercises.map((e) => e.id));
  const found = allExercises(state).filter((e) => !used.includes(e.id)
    && (place === 'Todos' || (place === 'Míos' ? mine.has(e.id) : e.place === place))
    && plain(e.name).includes(plain(query.trim())));
  return html`
    <input id="exercise-search" type="search" value=${query} placeholder="Buscar" aria-label="Buscar ejercicio" onInput=${(e) => setQuery(e.target.value)} />
    <${Chips} label="Filtro" options=${['Todos', 'Casa', 'Piscina', 'Míos'].map((p) => [p, p])} value=${place} onPick=${setPlace} />
    <div class="picker-list">
      ${found.map((e) => html`<button type="button" key=${e.id} class="list-row" onClick=${() => onPick(e)}><strong>${e.name}</strong><span class="soft">${e.place}</span></button>`)}
      ${!found.length && html`<p class="soft">No está en la lista. Puedes crearlo tú.</p>`}
    </div>
    <button type="button" class="secondary" onClick=${() => setCreating(true)}>Crear ejercicio personalizado</button>`;
}
