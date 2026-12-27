import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STARTER_ROUTINES } from '../app/js/exercises.js';
import * as L from '../app/js/logic.js';
import { STARTER_MOMENTS } from '../app/js/meals.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const DEFAULTS = { version: 1, settings: { weeklyGoal: 3, rest: 60, sound: true }, routines: STARTER_ROUTINES, customExercises: [], workouts: [], meals: [], moments: STARTER_MOMENTS, active: null };
const workout = (id, startedAt, sets, extra = {}) => ({ id, name: 'W', routineId: null, startedAt, durationSec: 60, exercises: [{ exerciseId: 'squat', name: 'Sentadillas', place: 'Casa', kind: 'reps', sets }], ...extra });

test('reads numbers with comma or dot and rejects the rest', () => {
  assert.deepEqual(['12,5', '12.5', ' 8 ', '', '-3', 'abc', '1,2,3', '.', '12kg'].map(L.toNumber), [12.5, 12.5, 8, 0, 0, 0, 0, 0, 0]);
});

test('formats clocks and sets', () => {
  assert.equal(L.formatClock(65), '1:05');
  assert.equal(L.formatClock(3725), '1:02:05');
  assert.equal(L.formatSet('swim', [1200, 5.5]), '1.200 m / 5,5 min');
  assert.equal(L.formatSet('swim', [100, 0]), '100 m');
  assert.equal(L.formatSet('weight', [0, 10]), '10 reps');
});

test('weeks run from Monday to Sunday, also across a year change', () => {
  assert.deepEqual(L.weekKeys(at(2026, 12, 25)).slice(0, 1), ['2026-12-21']);
  assert.equal(L.weekKeys(at(2026, 12, 27, 23)).at(-1), '2026-12-27');
  assert.equal(L.weekKeys(at(2027, 1, 1))[0], '2026-12-28');
});

test('two workouts on one day count as one trained day', () => {
  const days = L.trainedDays([workout('a', at(2026, 12, 21, 8), [[5]]), workout('b', at(2026, 12, 21, 20), [[5]]), workout('c', at(2026, 12, 20), [[5]])], at(2026, 12, 25));
  assert.deepEqual(days, [true, false, false, false, false, false, false]);
});

test('moving a workout to another day keeps its time', () => {
  assert.equal(L.moveToDay(at(2026, 12, 25, 18), '2026-11-30'), at(2026, 11, 30, 18));
});

test('a session starts from last time and only saves completed sets', () => {
  const state = { ...DEFAULTS, workouts: [workout('a', at(2026, 12, 20), [[20], [12.5]])] };
  const session = L.buildSession({ name: 'S', items: [{ exerciseId: 'squat', sets: 3 }, { exerciseId: 'gone', sets: 1 }] }, state, at(2026, 12, 21));
  assert.equal(session.exercises.length, 1);
  assert.deepEqual(session.exercises[0].sets.map((s) => s.values), [['20'], ['12,5'], ['12,5']]);
  assert.deepEqual(session.exercises[0].sets.map((s) => s.previous), [[20], [12.5], null]);
  assert.equal(L.finishSession(session, at(2026, 12, 21, 13), 'x'), null);
  session.exercises[0].sets[1].doneAt = session.startedAt + 600000;
  const saved = L.finishSession(session, session.startedAt + 900000, 'x');
  assert.deepEqual(saved.exercises[0].sets, [[12.5]]);
  assert.equal(saved.durationSec, 900);
  assert.equal(L.finishSession(session, session.startedAt + 9e7, 'x').durationSec, 600, 'forgotten session ends at its last set');
});

test('weight needs reps, not kilos; swimming does not need time', () => {
  assert.equal(L.missingColumn('weight', ['', '10']), null);
  assert.equal(L.missingColumn('weight', ['5', '']), 'Reps');
  assert.equal(L.missingColumn('swim', ['100', '']), null);
});

test('records need a previous best and must beat it', () => {
  const old = workout('a', at(2026, 12, 20), [[20]]), next = workout('b', at(2026, 12, 21), [[22]]);
  assert.equal(L.recordsIn(old, [next, old]).length, 0);
  assert.equal(L.recordsIn(next, [next, old])[0].value, 22);
  const session = { exerciseId: 'squat', sets: [{ values: ['25'], doneAt: 1 }] };
  assert.equal(L.isRecord(session, ['24'], [old]), false);
  assert.equal(L.isRecord(session, ['26'], [old]), true);
  assert.equal(L.isRecord(session, ['26'], []), false);
});

test('suggests the routine done the longest ago', () => {
  assert.equal(L.nextRoutine(STARTER_ROUTINES, []).id, 'full-body');
  assert.equal(L.nextRoutine(STARTER_ROUTINES, [workout('a', 5, [[1]], { routineId: 'full-body' })]).id, 'core');
  assert.equal(L.nextRoutine([], []), null);
});

test('a backup survives a round trip and damaged ones are rejected', () => {
  const state = { ...DEFAULTS, workouts: [workout('a', 1000, [[5]])] };
  const copy = () => JSON.parse(JSON.stringify(state));
  assert.deepEqual(L.readBackup(copy(), DEFAULTS), state);
  const broken = [null, [], {}, { ...copy(), version: 2 }, { ...copy(), workouts: [{}] }, { ...copy(), workouts: [workout('a', 1, [['<b>']])] },
    { ...copy(), customExercises: [{ id: 'a', name: 'b', place: 'c', kind: 'constructor' }] }, { ...copy(), settings: { weeklyGoal: 0 } }];
  for (const data of broken) assert.equal(L.readBackup(data, DEFAULTS), null);
});
