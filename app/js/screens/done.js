import { html, useState } from '../../vendor/preact-htm.js';
import { KINDS } from '../exercises.js';
import { countSets, dayKey, formatClock, formatNumber, recordsIn, totals, trainedDays, weekKeys } from '../logic.js';
import { useStore } from '../store.js';
import { Flower, go } from '../ui.js';
import { WorkoutSheet } from './progress.js';

export function Done({ id }) {
  const { workouts, settings } = useStore();
  const [editing, setEditing] = useState(false);
  const workout = workouts.find((w) => w.id === id);
  if (!workout) return html`<main class="scroll content top"><p>Este entreno ya no está.</p><button class="primary" onClick=${() => go('hoy')}>Volver</button></main>`;
  const now = Date.now(), goal = settings.weeklyGoal;
  const count = (list) => trainedDays(list, now).filter(Boolean).length;
  const days = count(workouts), before = count(workouts.filter((w) => w.id !== id));
  const completed = weekKeys(now).includes(dayKey(workout.startedAt)) && before < goal && days >= goal;
  const records = recordsIn(workout, workouts), total = totals(workout.exercises);
  return html`
    <main class="scroll celebration">
      <h1>${completed ? '¡Flor completa!' : '¡Entreno hecho!'}</h1>
      <p>${completed ? 'Has cumplido tu semana.' : days < goal ? `Llevas ${days} de ${goal} días esta semana.` : 'Tu flor ya estaba completa. Esto es un extra.'}</p>
      <div class="bloom"><${Flower} done=${days} goal=${goal} /></div>
      <div class="card stats">
        <div>${formatClock(workout.durationSec)}<small>Duración</small></div>
        <div>${countSets(workout.exercises)}<small>Series</small></div>
        <div>${formatNumber(total.value)}<small>${total.label}</small></div>
      </div>
      <p><strong>${records.length ? `Nuevo récord: ${records.map((r) => `${r.name}, ${formatNumber(r.value)} ${KINDS[r.kind].unit}`).join('; ')}.` : 'Un rato para ti que ya nadie te quita.'}</strong></p>
      <div class="stack bottom">
        <button class="link center" onClick=${() => setEditing(true)}>Corregir día o duración</button>
        <button class="primary" onClick=${() => go('hoy')}>Listo</button>
      </div>
      ${editing && html`<${WorkoutSheet} id=${id} onClose=${() => setEditing(false)} />`}
    </main>`;
}
