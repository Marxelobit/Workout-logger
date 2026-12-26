import { html, useState } from '../../vendor/preact-htm.js';
import { startRoutine } from '../actions.js';
import { countSets, dayKey, nextRoutine, trainedDays } from '../logic.js';
import { useStore } from '../store.js';
import { Flower, Icon, go, useToday } from '../ui.js';
import { MealSheet } from './meals.js';

const LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

function NextWorkout({ state, trainedToday }) {
  const { active, routines, workouts } = state;
  if (active) {
    const all = active.exercises.flatMap((e) => e.sets);
    return html`
      <section class="card stack">
        <div><div class="soft">Entreno en curso</div><h2 class="big">${active.name}</h2><div class="soft">${all.filter((s) => s.doneAt).length} de ${all.length} series hechas</div></div>
        <button class="primary" onClick=${() => go('sesion')}>Seguir entrenando</button>
      </section>`;
  }
  const next = nextRoutine(routines, workouts);
  if (!next) {
    return html`
      <section class="card stack">
        <div><h2 class="big">Prepara tu primera rutina</h2><div class="soft">O empieza un entreno libre y añade ejercicios sobre la marcha.</div></div>
        <button class="primary" onClick=${() => go('entreno')}>Ir a entrenar</button>
      </section>`;
  }
  return html`
    <section class="card stack">
      <div><div class="soft">${trainedToday ? 'Tu próximo entreno' : 'Hoy te propongo'}</div><h2 class="big">${next.name}</h2><div class="soft">${next.place}, ${next.items.length} ${next.items.length === 1 ? 'ejercicio' : 'ejercicios'}</div></div>
      <button class="primary" onClick=${() => startRoutine(next)}>Empezar</button>
    </section>`;
}

function TodayMeals({ meals }) {
  const today = useToday();
  const [writing, setWriting] = useState(false);
  const count = meals.filter((m) => m.day === today).length;
  return html`
    <section class="card row">
      <button class="plain grow" onClick=${() => go('comidas')}><h2>Comidas de hoy</h2><span class="soft">${count === 0 ? 'Aún no has apuntado nada' : count === 1 ? '1 apuntada' : `${count} apuntadas`}</span></button>
      <button class="secondary small" onClick=${() => setWriting(true)}>Apuntar</button>
      ${writing && html`<${MealSheet} day=${today} onClose=${() => setWriting(false)} />`}
    </section>`;
}

export function Home() {
  const state = useStore();
  const now = Date.now();
  const week = trainedDays(state.workouts, now);
  const done = week.filter(Boolean).length, goal = state.settings.weeklyGoal, left = goal - done;
  const today = (new Date(now).getDay() + 6) % 7;
  const date = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const last = state.workouts[0];
  const message = left <= 0 ? 'Semana cumplida. Tu flor está completa.'
    : `${left === 1 ? 'Te falta 1 día' : `Te faltan ${left} días`} de entreno para completarla.`;
  return html`
    <main class="scroll">
      <header class="hero">
        <div class="row"><div class="date">${date}</div><button class="round" aria-label="Ajustes" onClick=${() => go('ajustes')}><${Icon} name="settings" size=${22} /></button></div>
        <div class="row"><h1>Tu flor semanal</h1><${Flower} done=${done} goal=${goal} /></div>
        <p>${message}</p>
      </header>
      <div class="content">
        <div class="week">
          ${week.map((on, i) => html`
            <div key=${i} class=${`${on ? 'on' : ''} ${i === today ? 'today' : ''}`} role="img" aria-label=${`${DAYS[i]}: ${on ? 'entrenado' : 'sin entreno'}`}><span>${on && html`<${Icon} name="check" size=${16} width=${3.5} />`}</span>${LETTERS[i]}</div>`)}
        </div>
        <${NextWorkout} state=${state} trainedToday=${week[today]} />
        <${TodayMeals} meals=${state.meals} />
        ${last && html`
          <section class="card row">
            <div><h2>Último entreno</h2><div class="soft">${last.name}, ${dayKey(last.startedAt) === dayKey(now) ? 'hoy' : new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).format(last.startedAt)}, ${countSets(last.exercises)} series</div></div>
            <button class="secondary small" onClick=${() => go('progreso')}>Ver</button>
          </section>`}
      </div>
    </main>`;
}
