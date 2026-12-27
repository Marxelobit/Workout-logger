// Pure functions: no screen, no storage. Everything here is covered by tests/logic.test.js.
import { BUILT_IN, KINDS } from './exercises.js';
import { sortMeals, validMeal, validMoments } from './meals.js';

/* ---------- Text and numbers ---------- */

/** Reads "12,5" or "12.5". Anything that is not a positive number becomes 0. */
export function toNumber(text) {
  const clean = String(text).trim().replace(',', '.');
  const n = /^\d*\.?\d*$/.test(clean) ? parseFloat(clean) : 0;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const formatNumber = (n) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2, useGrouping: 'always' }).format(n);

/** Lower case without accents, for searching. */
export const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const two = (n) => String(n).padStart(2, '0');

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

export function formatSet(kind, values) {
  const [a, b] = values;
  if (kind === 'swim') return b ? `${formatNumber(a)} m / ${formatNumber(b)} min` : `${formatNumber(a)} m`;
  if (kind === 'weight') return a ? `${formatNumber(a)} kg × ${formatNumber(b)}` : `${formatNumber(b)} reps`;
  return `${formatNumber(a)} ${KINDS[kind].unit}`;
}

/* ---------- Dates (always the phone's local day, weeks start on Monday) ---------- */

export function dayKey(time) {
  const d = new Date(time);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** The seven day keys of the week that contains `time`. */
export function weekKeys(time) {
  const d = new Date(time);
  const monday = d.getDate() - ((d.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(d.getFullYear(), d.getMonth(), monday + i)));
}

/** Moves a moment to another day and keeps its time of day. */
export function moveToDay(time, key) {
  const [y, m, day] = key.split('-').map(Number);
  const d = new Date(time);
  d.setFullYear(y, m - 1, day);
  return d.getTime();
}

/** One boolean per day of the week. */
export function trainedDays(workouts, now) {
  const done = new Set(workouts.map((w) => dayKey(w.startedAt)));
  return weekKeys(now).map((key) => done.has(key));
}

/* ---------- Exercises and records ---------- */

export const allExercises = (state) => [...BUILT_IN, ...state.customExercises];
export const findExercise = (state, id) => allExercises(state).find((e) => e.id === id);

/** Sets from the last time this exercise was done, or []. Workouts are stored newest first. */
export function lastSets(workouts, exerciseId) {
  for (const w of workouts) {
    const found = w.exercises.find((e) => e.exerciseId === exerciseId);
    if (found) return found.sets;
  }
  return [];
}

/** Best value of the first column: reps, seconds, metres or kg. */
export function bestOf(workouts, exerciseId) {
  const values = workouts.flatMap((w) => w.exercises)
    .filter((e) => e.exerciseId === exerciseId)
    .flatMap((e) => e.sets.map((set) => set[0]));
  return Math.max(0, ...values);
}

/** Records list for the progress screen, most recently trained first. */
export function allRecords(workouts) {
  const seen = new Map();
  for (const e of workouts.flatMap((w) => w.exercises)) if (!seen.has(e.exerciseId)) seen.set(e.exerciseId, e);
  return [...seen.values()]
    .map((e) => ({ exerciseId: e.exerciseId, name: e.name, kind: e.kind, best: bestOf(workouts, e.exerciseId) }))
    .filter((r) => r.best > 0);
}

/** Records broken in one workout. The first time an exercise is done does not count as a record. */
export function recordsIn(workout, workouts) {
  const earlier = workouts.filter((w) => w.id !== workout.id && w.startedAt < workout.startedAt);
  return workout.exercises
    .map((e) => ({ name: e.name, kind: e.kind, value: bestOf([workout], e.exerciseId), before: bestOf(earlier, e.exerciseId) }))
    .filter((r) => r.before > 0 && r.value > r.before);
}

/* ---------- Sessions ---------- */

const asText = (n) => (n ? String(n).replace('.', ',') : '');

/** Copies the exercise into the session, with last time's numbers already filled in. */
export function buildSessionExercise(exercise, setCount, workouts) {
  const last = lastSets(workouts, exercise.id);
  const blank = KINDS[exercise.kind].cols.map(() => 0);
  const suggested = (i) => last[i] ?? last.at(-1) ?? exercise.start ?? blank;
  return {
    exerciseId: exercise.id, name: exercise.name, place: exercise.place, kind: exercise.kind,
    sets: Array.from({ length: setCount }, (_, i) => ({ values: suggested(i).map(asText), previous: last[i] ?? null, doneAt: null })),
  };
}

export function buildSession({ name, routineId = null, items }, state, now) {
  const exercises = items
    .map((item) => ({ exercise: findExercise(state, item.exerciseId), sets: item.sets }))
    .filter((x) => x.exercise)
    .map((x) => buildSessionExercise(x.exercise, x.sets, state.workouts));
  return { name, routineId, startedAt: now, rest: null, exercises };
}

/** Name of the column that is still empty, or null when the set can be marked as done. */
export function missingColumn(kind, values) {
  const { cols, main } = KINDS[kind];
  return toNumber(values[main]) ? null : cols[main];
}

/** True when marking this set beats both history and the sets already done today. */
export function isRecord(sessionExercise, values, workouts) {
  const before = bestOf(workouts, sessionExercise.exerciseId);
  const today = Math.max(0, ...sessionExercise.sets.filter((s) => s.doneAt).map((s) => toNumber(s.values[0])));
  return before > 0 && toNumber(values[0]) > Math.max(before, today);
}

const IDLE_LIMIT = 30 * 60 * 1000;

/** Turns the session into a saved workout. Only sets marked as done are kept. Returns null if there are none. */
export function finishSession(session, now, id) {
  const exercises = session.exercises
    .map(({ exerciseId, name, place, kind, sets }) => ({ exerciseId, name, place, kind, sets: sets.filter((s) => s.doneAt).map((s) => s.values.map(toNumber)) }))
    .filter((e) => e.sets.length);
  if (!exercises.length) return null;
  // If the app was left open for a long time, the workout ended at the last set.
  const lastDone = Math.max(...session.exercises.flatMap((e) => e.sets.map((s) => s.doneAt ?? 0)));
  const end = now - lastDone > IDLE_LIMIT ? lastDone : now;
  return {
    id, name: session.name, routineId: session.routineId, startedAt: session.startedAt,
    durationSec: Math.max(0, Math.round((end - session.startedAt) / 1000)), exercises, updatedAt: now,
  };
}

/** Swimming adds up metres. Any other workout counts exercises. */
export function totals(exercises) {
  const swim = exercises.filter((e) => e.kind === 'swim');
  if (!swim.length) return { label: 'Ejercicios', value: exercises.length };
  return { label: 'Metros', value: swim.reduce((sum, e) => sum + e.sets.reduce((s, set) => s + set[0], 0), 0) };
}

export const countSets = (exercises) => exercises.reduce((sum, e) => sum + e.sets.length, 0);

export const sortWorkouts = (workouts) => [...workouts].sort((a, b) => b.startedAt - a.startedAt);

/** The routine that has gone the longest without being done. */
export function nextRoutine(routines, workouts) {
  const lastTime = (r) => workouts.find((w) => w.routineId === r.id)?.startedAt ?? 0;
  return routines.reduce((next, r) => (!next || lastTime(r) < lastTime(next) ? r : next), null);
}

/* ---------- Saved data ---------- */

const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isText = (x) => typeof x === 'string';
const isAmount = (x) => Number.isFinite(x) && x >= 0;
const isSetOf = (kind) => (set) => Array.isArray(set) && set.length === KINDS[kind].cols.length && set.every(isAmount);
const hasKind = (e) => Object.hasOwn(KINDS, e.kind);

const validExercise = (e) => isObject(e) && isText(e.id) && isText(e.name) && isText(e.place) && hasKind(e);
const validRoutine = (r) => isObject(r) && isText(r.id) && isText(r.name) && isText(r.place) && Array.isArray(r.items)
  && r.items.every((i) => isObject(i) && isText(i.exerciseId) && Number.isInteger(i.sets) && i.sets >= 1 && i.sets <= 20);
const validWorkout = (w) => isObject(w) && isText(w.id) && isText(w.name) && isAmount(w.startedAt) && isAmount(w.durationSec) && Array.isArray(w.exercises)
  && w.exercises.every((e) => isObject(e) && isText(e.exerciseId) && isText(e.name) && hasKind(e) && Array.isArray(e.sets) && e.sets.length > 0 && e.sets.every(isSetOf(e.kind)));

/** Checks a backup before it replaces the current data. Returns the clean state, or null if it is not valid. */
export function readBackup(data, defaults) {
  if (!isObject(data) || data.version !== defaults.version || !isObject(data.settings)) return null;
  // Copies made before the food diary existed have no meals or moments.
  const { routines, customExercises, workouts, settings, meals = [], moments = defaults.moments } = data;
  if (![routines, customExercises, workouts].every(Array.isArray)) return null;
  if (!routines.every(validRoutine) || !customExercises.every(validExercise) || !workouts.every(validWorkout)) return null;
  if (!Array.isArray(meals) || !meals.every(validMeal) || !validMoments(moments)) return null;
  const { weeklyGoal, rest, sound } = { ...defaults.settings, ...settings };
  if (!Number.isInteger(weeklyGoal) || weeklyGoal < 1 || weeklyGoal > 7 || !isAmount(rest)) return null;
  return { ...defaults, settings: { weeklyGoal, rest, sound: !!sound }, routines, customExercises, workouts: sortWorkouts(workouts), meals: sortMeals(meals), moments, active: null };
}
