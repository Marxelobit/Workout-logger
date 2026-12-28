import { html, useState } from '../../vendor/preact-htm.js';
import { startWorkout } from '../actions.js';
import { KINDS } from '../exercises.js';
import { allRecords, countSets, dayKey, findExercise, formatClock, formatNumber, formatSet, moveToDay, sortWorkouts, totals } from '../logic.js';
import { getState, update, useStore } from '../store.js';
import { ConfirmButton, Sheet, toast } from '../ui.js';
import { EatingWeek } from './meals.js';
import { RecapCard } from './recap.js';

const PAGE = 20;
const formatDay = (time) => new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(time);

function summary(workout) {
  const total = totals(workout.exercises), sets = countSets(workout.exercises);
  return total.label === 'Metros' && total.value ? `${formatNumber(total.value)} m` : `${sets} ${sets === 1 ? 'serie' : 'series'}`;
}

/** Detail of a saved workout. Day and duration can be corrected, for example after logging the pool from home. */
export function WorkoutSheet({ id, onClose }) {
  const workout = useStore().workouts.find((w) => w.id === id);
  if (!workout) return null;
  const change = (patch) => update((s) => ({ ...s, workouts: sortWorkouts(s.workouts.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: Date.now() } : w))) }));
  const changeDay = (e) => {
    const key = e.target.value;
    if (!key || key > dayKey(Date.now())) { e.target.value = dayKey(workout.startedAt); toast('Elige hoy o un día pasado.'); return; }
    change({ startedAt: moveToDay(workout.startedAt, key) });
  };
  const changeMinutes = (e) => {
    const minutes = Math.round(Number(e.target.value));
    if (minutes >= 1 && minutes <= 1440) change({ durationSec: minutes * 60 });
    else e.target.value = Math.max(1, Math.round(workout.durationSec / 60));
  };
  const remove = () => { onClose(); update((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== id) })); };
  const items = workout.exercises.filter((e) => findExercise(getState(), e.exerciseId)).map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length }));
  return html`
    <${Sheet} title=${workout.name} onClose=${onClose}>
      <div class="two-fields">
        <label class="field">Día<input id="workout-day" type="date" value=${dayKey(workout.startedAt)} max=${dayKey(Date.now())} onChange=${changeDay} /></label>
        <label class="field">Minutos<input id="workout-minutes" type="number" inputmode="numeric" min="1" max="1440" value=${Math.max(1, Math.round(workout.durationSec / 60))} onChange=${changeMinutes} /></label>
      </div>
      <div>${workout.exercises.map((e) => html`<div key=${e.exerciseId} class="list-row"><strong>${e.name}</strong><span class="soft right">${e.sets.map((set, i) => html`<div key=${i}>${formatSet(e.kind, set)}</div>`)}</span></div>`)}</div>
      ${items.length > 0 && html`<button class="secondary" onClick=${() => { onClose(); startWorkout({ name: workout.name, routineId: workout.routineId, items }); }}>Repetir este entreno</button>`}
      <${ConfirmButton} class="link center" confirm="Toca otra vez para borrarlo" onConfirm=${remove}>Borrar entreno<//>
    <//>`;
}

export function Progress() {
  const { workouts } = useStore();
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const records = allRecords(workouts);
  if (!workouts.length) return html`<main class="scroll content top"><h1>Tu progreso</h1><p class="soft">Aquí verás tus entrenos y tus récords en cuanto termines el primero.</p><${RecapCard} /><${EatingWeek} /></main>`;
  return html`
    <main class="scroll content top">
      <h1>${workouts.length === 1 ? 'Tu primer entreno' : `${workouts.length} entrenos hechos`}</h1>
      <${RecapCard} />
      <${EatingWeek} />
      <section class="card">
        <h2>Últimos entrenos</h2>
        ${workouts.slice(0, shown).map((w) => html`
          <button key=${w.id} class="list-row" onClick=${() => setOpen(w.id)}>
            <span><strong>${w.name}</strong><span class="soft block">${formatDay(w.startedAt)}</span></span>
            <span class="soft right">${summary(w)}<span class="block">${formatClock(w.durationSec)}</span></span>
          </button>`)}
        ${workouts.length > shown && html`<button class="secondary wide" onClick=${() => setShown(shown + PAGE)}>Ver más</button>`}
      </section>
      ${records.length > 0 && html`
        <section class="card">
          <h2>Récords</h2>
          ${records.map((r) => html`<div key=${r.exerciseId} class="list-row"><span>${r.name}</span><strong>${formatNumber(r.best)} ${KINDS[r.kind].unit}</strong></div>`)}
        </section>`}
      ${open && html`<${WorkoutSheet} key=${open} id=${open} onClose=${() => setOpen(null)} />`}
    </main>`;
}
