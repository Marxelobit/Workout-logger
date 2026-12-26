import { html, useState } from '../../vendor/preact-htm.js';
import { startRoutine, startWorkout } from '../actions.js';
import { KINDS } from '../exercises.js';
import { findExercise } from '../logic.js';
import { getState, newId, update, useStore } from '../store.js';
import { Chips, ConfirmButton, ExerciseForm, ExercisePicker, Icon, PlayIcon, Sheet, Stepper, go, toast } from '../ui.js';

function RoutineEditor({ routine, onClose }) {
  const [draft, setDraft] = useState(routine ?? { id: null, name: '', place: 'Casa', items: [] });
  const [picking, setPicking] = useState(false);
  const setItems = (change) => setDraft((d) => ({ ...d, items: change(d.items) }));
  const name = draft.name.trim(), ready = name && draft.items.length;

  const move = (i, step) => setItems((items) => {
    const next = [...items];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    return next;
  });
  const save = () => {
    const saved = { ...draft, name, id: draft.id ?? newId(), updatedAt: Date.now() };
    update((s) => ({ ...s, routines: routine ? s.routines.map((r) => (r.id === saved.id ? saved : r)) : [...s.routines, saved] }));
    onClose();
  };
  const remove = () => {
    update((s) => ({ ...s, routines: s.routines.filter((r) => r.id !== draft.id) }));
    onClose();
  };

  if (picking) {
    return html`
      <${Sheet} key="pick" title="Añadir ejercicio" onClose=${() => setPicking(false)}>
        <${ExercisePicker} used=${draft.items.map((i) => i.exerciseId)}
          onPick=${(e) => { setItems((items) => [...items, { exerciseId: e.id, sets: 3 }]); setPicking(false); }} />
      <//>`;
  }
  return html`
    <${Sheet} key="edit" title=${routine ? 'Editar rutina' : 'Nueva rutina'} keepOpen onClose=${onClose}>
      <label class="field">Nombre<input id="routine-name" value=${draft.name} maxlength="60" autocomplete="off" placeholder="Piernas en casa" onInput=${(e) => setDraft((d) => ({ ...d, name: e.target.value }))} /></label>
      <${Chips} label="Lugar" options=${[['Casa', 'Casa'], ['Piscina', 'Piscina'], ['Aire libre', 'Aire libre']]} value=${draft.place} onPick=${(place) => setDraft((d) => ({ ...d, place }))} />
      <div>
        ${draft.items.map((item, i) => {
          const label = findExercise(getState(), item.exerciseId)?.name ?? 'Ejercicio borrado';
          return html`
            <div key=${item.exerciseId} class="routine-item">
              <strong>${label}</strong>
              <div class="row">
                <${Stepper} label=${`Series de ${label}`} value=${item.sets} min=${1} max=${20} onChange=${(sets) => setItems((items) => items.map((x, n) => (n === i ? { ...x, sets } : x)))} />
                <span class="soft">${item.sets === 1 ? 'serie' : 'series'}</span>
                <span class="grow" />
                <button type="button" class="icon" aria-label=${`Subir ${label}`} disabled=${i === 0} onClick=${() => move(i, -1)}><${Icon} name="up" size=${20} /></button>
                <button type="button" class="icon" aria-label=${`Bajar ${label}`} disabled=${i === draft.items.length - 1} onClick=${() => move(i, 1)}><${Icon} name="down" size=${20} /></button>
                <button type="button" class="quiet" aria-label=${`Quitar ${label}`} onClick=${() => setItems((items) => items.filter((_, n) => n !== i))}>Quitar</button>
              </div>
            </div>`;
        })}
        ${!draft.items.length && html`<p class="soft">Añade al menos un ejercicio.</p>`}
      </div>
      <button type="button" class="secondary" onClick=${() => setPicking(true)}>Añadir ejercicio</button>
      <button type="button" class="primary" disabled=${!ready} onClick=${save}>Guardar rutina</button>
      ${routine && html`<${ConfirmButton} class="link center" confirm="Toca otra vez para borrarla" onConfirm=${remove}>Borrar rutina<//>`}
    <//>`;
}

function CustomEditor({ exercise, onClose }) {
  const remove = () => {
    update((s) => ({
      ...s,
      customExercises: s.customExercises.filter((e) => e.id !== exercise.id),
      routines: s.routines.map((r) => ({ ...r, items: r.items.filter((i) => i.exerciseId !== exercise.id) })).filter((r) => r.items.length),
    }));
    onClose();
  };
  const inUse = exercise && getState().routines.some((r) => r.items.some((i) => i.exerciseId === exercise.id));
  return html`
    <${Sheet} title=${exercise ? 'Editar ejercicio' : 'Ejercicio personalizado'} onClose=${onClose}>
      <${ExerciseForm} exercise=${exercise} cta=${exercise ? 'Guardar' : 'Crear ejercicio'} onSaved=${onClose} />
      ${exercise && html`
        <${ConfirmButton} class="link center" confirm=${inUse ? 'También se quitará de tus rutinas. ¿Borrar?' : 'Toca otra vez para borrarlo'} onConfirm=${remove}>Borrar ejercicio<//>
        <p class="soft">Los entrenos que ya hiciste con él se conservan.</p>`}
    <//>`;
}

export function Routines() {
  const state = useStore();
  const [sheet, setSheet] = useState(null); // { type: 'routine' | 'custom', value }
  const close = () => setSheet(null);
  const start = (routine) => (routine.items.length ? startRoutine(routine) : toast('Esta rutina está vacía.'));
  return html`
    <main class="scroll content top">
      <h1>Entrenar sin gimnasio</h1>
      ${state.active && html`<button class="primary" onClick=${() => go('sesion')}>Seguir con ${state.active.name}</button>`}
      ${state.routines.map((r) => html`
        <section key=${r.id} class=${`routine ${r.place === 'Piscina' ? 'water' : r.place === 'Aire libre' ? 'outdoor' : ''}`}>
          <div class="grow">
            <div class="place">${r.place}</div>
            <h2>${r.name}</h2>
            <div class="names">${r.items.map((i) => findExercise(state, i.exerciseId)?.name).filter(Boolean).join(', ')}</div>
            <button class="link" aria-label=${`Editar ${r.name}`} onClick=${() => setSheet({ type: 'routine', value: r })}>Editar</button>
          </div>
          <button class="round large" aria-label=${`Empezar ${r.name}`} onClick=${() => start(r)}><${PlayIcon} /></button>
        </section>`)}
      <button class="secondary" onClick=${() => setSheet({ type: 'routine' })}>Nueva rutina</button>
      <section class="card">
        <h2>Ejercicios personalizados</h2>
        ${!state.customExercises.length && html`<p class="soft">Bailar, yoga, comba… lo que hagas tú y no esté en la lista.</p>`}
        ${state.customExercises.map((e) => html`
          <div key=${e.id} class="list-row">
            <button class="plain grow" aria-label=${`Editar ${e.name}`} onClick=${() => setSheet({ type: 'custom', value: e })}><strong>${e.name}</strong><span class="soft">${e.place}, ${KINDS[e.kind].name.toLowerCase()}</span></button>
            <button class="link" aria-label=${`Empezar ${e.name}`} onClick=${() => startWorkout({ name: e.name, items: [{ exerciseId: e.id, sets: 1 }] })}>Empezar</button>
          </div>`)}
        <button class="secondary wide" onClick=${() => setSheet({ type: 'custom' })}>Crear ejercicio</button>
      </section>
      <button class="outline" onClick=${() => startWorkout({ name: 'Entreno libre', items: [] })}>Entreno libre</button>
      ${sheet?.type === 'routine' && html`<${RoutineEditor} routine=${sheet.value} onClose=${close} />`}
      ${sheet?.type === 'custom' && html`<${CustomEditor} exercise=${sheet.value} onClose=${close} />`}
    </main>`;
}
