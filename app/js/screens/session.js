import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { KINDS } from '../exercises.js';
import { bestOf, buildSessionExercise, finishSession, formatClock, formatNumber, formatSet, isRecord, missingColumn, sortWorkouts, toNumber, totals } from '../logic.js';
import { getState, newId, update, useStore } from '../store.js';
import { ConfirmButton, ExercisePicker, Icon, Sheet, chime, go, toast } from '../ui.js';

/* ---------- Changes to the workout in progress ---------- */

const changeActive = (change) => update((s) => (s.active ? { ...s, active: { ...s.active, ...change(s.active) } } : s));
const changeExercise = (i, change) => changeActive((a) => ({ exercises: a.exercises.map((e, n) => (n === i ? { ...e, ...change(e) } : e)) }));
const changeSet = (i, j, change) => changeExercise(i, (e) => ({ sets: e.sets.map((s, n) => (n === j ? { ...s, ...change(s) } : s)) }));
const setRest = (rest) => changeActive(() => ({ rest }));

function toggleSet(i, j) {
  const { active, workouts, settings } = getState();
  const exercise = active.exercises[i], set = exercise.sets[j];
  if (set.doneAt) { changeSet(i, j, () => ({ doneAt: null })); return; }
  const missing = missingColumn(exercise.kind, set.values);
  if (missing) { toast(`Rellena primero: ${missing.toLowerCase()}.`); return; }
  const record = isRecord(exercise, set.values, workouts), now = Date.now();
  changeSet(i, j, () => ({ doneAt: now }));
  if (settings.rest) setRest({ end: now + settings.rest * 1000, total: settings.rest });
  chime(record ? 660 : 520);
  if (record) toast(`Nuevo récord en ${exercise.name.toLowerCase()}: ${formatNumber(toNumber(set.values[0]))} ${KINDS[exercise.kind].unit}`);
}

function finish() {
  const workout = finishSession(getState().active, Date.now(), newId());
  if (!workout) { toast('Marca al menos una serie para guardar.'); return; }
  update((s) => ({ ...s, workouts: sortWorkouts([workout, ...s.workouts]), active: null }));
  go(`hecho-${workout.id}`);
}

/* ---------- Clocks: always measured against the real time, so locking the phone does not stop them ---------- */

function useNow(interval) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, interval);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

const Elapsed = ({ from }) => formatClock((useNow(1000) - from) / 1000);

function RestBar({ rest }) {
  const now = useNow(250);
  const left = Math.max(0, (rest.end - now) / 1000);
  useEffect(() => {
    if (left > 0) return;
    setRest(null);
    // Stay quiet if the rest ended a while ago, with the phone locked.
    if (Date.now() - rest.end < 5000) { chime(660); toast('Descanso terminado. Siguiente serie.'); }
  }, [left > 0]);
  const add = (seconds) => setRest({ end: rest.end + seconds * 1000, total: Math.max(rest.total, left + seconds) });
  return html`
    <section class="rest" aria-label="Descanso">
      <div class="bar"><div style=${{ width: `${Math.min(100, (left / rest.total) * 100)}%` }} /></div>
      <div class="row">
        <div class="grow"><div class="soft">Descanso</div><div class="clock" role="timer">${formatClock(Math.ceil(left))}</div></div>
        <button class="secondary small" aria-label="Quitar 15 segundos" onClick=${() => add(-15)}>−15</button>
        <button class="secondary small" aria-label="Añadir 15 segundos" onClick=${() => add(15)}>+15</button>
        <button class="primary small" onClick=${() => setRest(null)}>Saltar</button>
      </div>
    </section>`;
}

/** Keeps the screen on during the workout, where the browser allows it. */
function useScreenOn() {
  useEffect(() => {
    let lock = null, closed = false;
    const ask = async () => {
      if (document.visibilityState !== 'visible' || !navigator.wakeLock) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (closed) lock.release();
      } catch { /* low battery or not allowed */ }
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { closed = true; document.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
  }, []);
}

/* ---------- Screen ---------- */

function ExerciseCard({ exercise, index, workouts }) {
  const { name, place, kind, sets } = exercise;
  const { cols, unit } = KINDS[kind];
  const best = bestOf(workouts, exercise.exerciseId);
  const setValue = (j, c, value) => changeSet(index, j, (s) => ({ values: s.values.map((v, n) => (n === c ? value : v)) }));
  const addSet = () => changeExercise(index, (e) => ({ sets: [...e.sets, { values: e.sets.at(-1)?.values ?? cols.map(() => ''), previous: null, doneAt: null }] }));
  const removeSet = () => changeExercise(index, (e) => ({ sets: e.sets.slice(0, -1) }));
  const remove = () => changeActive((a) => ({ exercises: a.exercises.filter((_, n) => n !== index) }));
  return html`
    <section class=${`card exercise ${cols.length === 2 ? 'two' : ''}`}>
      <div class="row"><h2>${name}</h2><${ConfirmButton} class="quiet" aria-label=${`Quitar ${name}`} confirm="¿Quitar?" skip=${!sets.some((s) => s.doneAt)} onConfirm=${remove}>Quitar<//></div>
      <div class="soft">${place}${best ? `, récord ${formatNumber(best)} ${unit}` : ', primera vez'}</div>
      <div class="set head" aria-hidden="true"><span>Serie</span><span>Anterior</span>${cols.map((c) => html`<span key=${c}>${c}</span>`)}<span>Hecha</span></div>
      ${sets.map((set, j) => html`
        <div key=${j} class=${set.doneAt ? 'set done' : 'set'}>
          <strong>${j + 1}</strong>
          <span class="soft">${set.previous ? formatSet(kind, set.previous) : '–'}</span>
          ${cols.map((c, n) => html`<input key=${c} inputmode="decimal" maxlength="7" autocomplete="off" placeholder="0" value=${set.values[n]} aria-label=${`${c}, serie ${j + 1} de ${name}`}
            onFocus=${(e) => e.target.select()} onInput=${(e) => setValue(j, n, e.target.value)} />`)}
          <button class="tick" aria-pressed=${!!set.doneAt} aria-label=${`Serie ${j + 1} de ${name} hecha`} onClick=${() => toggleSet(index, j)}><span>${set.doneAt && html`<${Icon} name="check" size=${19} width=${3.5} />`}</span></button>
        </div>`)}
      <div class="row">
        <button class="secondary grow" onClick=${addSet}>Añadir serie</button>
        ${sets.length > 1 && !sets.at(-1).doneAt && html`<button class="secondary" aria-label=${`Quitar la última serie de ${name}`} onClick=${removeSet}>−</button>`}
      </div>
    </section>`;
}

export function Session() {
  const { active, workouts } = useStore();
  const [picking, setPicking] = useState(false);
  useScreenOn();
  if (!active) return null;
  const all = active.exercises.flatMap((e) => e.sets), done = all.filter((s) => s.doneAt).length;
  const total = totals(active.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.doneAt).map((s) => s.values.map(toNumber)) }))
    .filter((e) => e.sets.length || e.kind === 'swim'));
  const discard = () => { update((s) => ({ ...s, active: null })); go('entreno'); };
  const addExercise = (exercise) => {
    changeActive((a) => ({ exercises: [...a.exercises, buildSessionExercise(exercise, 1, workouts)] }));
    setPicking(false);
  };
  return html`
    <header class="session-head">
      <div class="row">
        <button class="icon" aria-label="Minimizar entreno" onClick=${() => go('hoy')}><${Icon} name="down" /></button>
        <h1 class="grow">${active.name}</h1>
        <${ConfirmButton} class="primary small" confirm="¿Ya está?" skip=${done === 0 || done === all.length} onConfirm=${finish}>Terminar<//>
      </div>
      <div class="stats">
        <div><${Elapsed} from=${active.startedAt} /><small>Duración</small></div>
        <div>${done}/${all.length}<small>Series</small></div>
        <div>${formatNumber(total.value)}<small>${total.label}</small></div>
      </div>
    </header>
    <main class="scroll content session">
      ${!active.exercises.length && html`<p class="soft">Añade el primer ejercicio: de casa, de piscina o uno tuyo.</p>`}
      ${active.exercises.map((e, i) => html`<${ExerciseCard} key=${e.exerciseId} exercise=${e} index=${i} workouts=${workouts} />`)}
      <button class="outline" onClick=${() => setPicking(true)}>Añadir ejercicio</button>
      <${ConfirmButton} class="link center" confirm="Se perderá este entreno. ¿Descartar?" skip=${done === 0} onConfirm=${discard}>Descartar entreno<//>
    </main>
    ${active.rest && html`<${RestBar} rest=${active.rest} />`}
    ${picking && html`<${Sheet} title="Añadir ejercicio" onClose=${() => setPicking(false)}><${ExercisePicker} used=${active.exercises.map((e) => e.exerciseId)} onPick=${addExercise} /><//>`}`;
}
