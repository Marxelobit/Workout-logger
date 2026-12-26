import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBackup, weekKeys } from '../app/js/logic.js';
import * as M from '../app/js/meals.js';

const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const meal = (id, day, extra = {}) => ({ id, day, time: '14:00', moment: 'Comida', text: 'Arroz', rate: 'good', ...extra });
const DEFAULTS = { version: 1, settings: { weeklyGoal: 3, rest: 60, sound: true }, routines: [], customExercises: [], workouts: [], meals: [], moments: M.STARTER_MOMENTS, active: null };

test('moves between days across months, years and clock changes', () => {
  assert.equal(M.shiftDay('2026-12-28', 7), '2027-01-04');
  assert.equal(M.shiftDay('2026-03-30', -7), '2026-03-23');
  assert.equal(M.shiftDay('2026-10-24', 1), '2026-10-25');
});

test('suggests the current time only for a meal that is happening now', () => {
  const now = at(2026, 12, 26, 13, 5);
  assert.equal(M.suggestTime('Comida', '2026-12-26', now), '13:05');
  assert.equal(M.suggestTime('Desayuno', '2026-12-26', now), '09:00');
  assert.equal(M.suggestTime('Comida', '2026-12-25', now), '14:00');
  assert.equal(M.suggestTime('Pica-pica', '2026-12-26', now), '13:05');
  assert.equal(M.suggestTime('constructor', '2026-12-26', now), '13:05');
});

test('groups a day by moment, in time order, and keeps removed moments', () => {
  const meals = [meal('a', '2026-12-26', { time: '15:00' }), meal('b', '2026-12-26', { time: '13:00' }), meal('c', '2026-12-26', { moment: 'Recena' }), meal('d', '2026-12-25')];
  const groups = M.groupDay(meals, ['Desayuno', 'Comida'], '2026-12-26');
  assert.deepEqual(groups.map((g) => [g.name, g.meals.map((m) => m.id)]), [['Desayuno', []], ['Comida', ['b', 'a']], ['Recena', ['c']]]);
});

test('the week counts only its own rated meals', () => {
  const meals = [meal('a', '2026-12-21'), meal('b', '2026-12-27', { rate: 'junk' }), meal('c', '2026-12-26', { rate: null }), meal('d', '2026-12-20')];
  assert.deepEqual(M.countRates(meals, weekKeys(at(2026, 12, 26))), { total: 2, good: 1, mid: 0, junk: 1 });
});

test('offers this moment first, then the most repeated, with the latest rating', () => {
  const meals = M.sortMeals([
    meal('a', '2026-12-20', { text: 'Pizza', rate: 'junk' }), meal('b', '2026-12-21', { text: 'pizza', rate: 'mid' }),
    meal('c', '2026-12-22', { text: 'Yogur', moment: 'Desayuno' })]);
  assert.deepEqual(M.frequentMeals(meals, 'Desayuno'), [{ text: 'Yogur', rate: 'good' }, { text: 'pizza', rate: 'mid' }]);
  assert.deepEqual(M.frequentMeals(meals, 'Comida', 'yog').map((f) => f.text), ['Yogur']);
  assert.deepEqual(M.frequentMeals(meals, 'Comida', 'Pizza'), []);
});

test('backups keep the diary, old backups still work and damaged meals are rejected', () => {
  const state = { ...DEFAULTS, meals: [meal('a', '2026-12-26'), meal('b', '2026-12-25', { rate: null })], moments: [...M.STARTER_MOMENTS, 'Recena'] };
  const copy = () => JSON.parse(JSON.stringify(state));
  assert.deepEqual(readBackup(copy(), DEFAULTS), state);
  const { meals, moments, ...old } = copy();
  assert.deepEqual(readBackup(old, DEFAULTS), DEFAULTS);
  const wrong = [{ rate: 'constructor' }, { day: '2026-02-31' }, { day: undefined }, { time: '25:00' }, { text: '' }, { moment: 3 }];
  for (const extra of wrong) assert.equal(readBackup({ ...copy(), meals: [meal('a', '2026-12-26', extra)] }, DEFAULTS), null);
  assert.equal(readBackup({ ...copy(), moments: [1] }, DEFAULTS), null);
});
