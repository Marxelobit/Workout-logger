import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as R from '../app/js/recap.js';

const at = (d, h = 18) => new Date(2026, 11, d, h).getTime();
const workout = (id, day, exercises, durationSec = 1800) => ({ id, name: id, startedAt: at(day), durationSec, exercises });
const squat = (...reps) => ({ exerciseId: 'squat', name: 'Sentadillas', kind: 'reps', sets: reps.map((n) => [n]) });
const crawl = (...metres) => ({ exerciseId: 'crawl', name: 'Crol', kind: 'swim', sets: metres.map((n) => [n, 0]) });
const press = (...sets) => ({ exerciseId: 'press', name: 'Press', kind: 'weight', sets });
const meal = (day, text, rate, moment = 'Comida') => ({ id: day + text, day: `2026-12-${day}`, time: '14:00', moment, text, rate });

// Newest first, like the real data. The week under test goes from Monday 21 to Sunday 27.
const workouts = [
  workout('e', 28, [squat(30)]), workout('d', 27, [squat(16), press([5, 10], [6, 8])]), workout('c', 23, [squat(12, 14), crawl(100, 50)]),
  workout('b', 23, [squat(10)], 600), workout('a', 20, [squat(11)])];
const meals = [
  meal('28', 'Sopa', 'good'), meal('27', 'Pizza', 'junk'), meal('23', 'Yogur', 'good', 'Desayuno'), meal('23', 'Lentejas', 'good'),
  meal('22', 'yogur', 'good', 'Pica-pica'), meal('21', 'Pasta', 'mid'), meal('21', 'Pan', null), meal('20', 'Pizza', 'junk')];
const state = { workouts, meals };

test('adds up the exercise of the week, from Monday to Sunday', () => {
  const recap = R.buildRecap(state, '2026-12-24');
  assert.deepEqual([recap.days[0], recap.days[6]], ['2026-12-21', '2026-12-27']);
  assert.deepEqual(recap.trainedDays, [false, false, true, false, false, false, true]);
  assert.deepEqual([recap.workouts, recap.seconds, recap.sets, recap.metres], [3, 4200, 8, 150]);
  assert.deepEqual(recap.exercises.map((e) => [e.exerciseId, e.sets, e.amount]), [['squat', 4, 52], ['press', 2, 18], ['crawl', 2, 150]]);
});

test('a record broken twice in the week appears once, from the first mark to the last', () => {
  assert.deepEqual(R.buildRecap(state, '2026-12-21').records, [{ name: 'Sentadillas', kind: 'reps', value: 16, before: 11 }]);
});

test('counts the meals of the week by rating and finds what stands out', () => {
  const recap = R.buildRecap(state, '2026-12-21');
  assert.deepEqual(recap.rates, { total: 5, good: 3, mid: 1, junk: 1 });
  assert.deepEqual([recap.meals, recap.unrated, recap.healthyShare, recap.snacks, recap.healthiestDay], [6, 1, 60, 1, 2]);
  assert.equal(recap.repeated.count, 2);
});

test('an empty week has no highlights', () => {
  const recap = R.buildRecap(state, '2026-12-08');
  assert.equal(recap.empty, true);
  assert.deepEqual([recap.healthyShare, recap.repeated, recap.healthiestDay, recap.records], [null, null, null, []]);
  assert.equal(R.firstDay({ workouts: [], meals: [] }), null);
  assert.equal(R.firstDay(state), '2026-12-20');
});

test('offers last week on Monday and Tuesday, and the current one from Sunday', () => {
  assert.equal(R.suggestedWeek(state, '2026-12-28'), '2026-12-21');
  assert.equal(R.suggestedWeek(state, '2026-12-30'), '2026-12-28');
  assert.deepEqual(['26', '27', '28', '29', '30'].map((d) => R.showsOnHome(state, `2026-12-${d}`)), [false, true, true, true, false]);
  assert.equal(R.showsOnHome({ workouts: [], meals: [] }, '2026-12-28'), false);
  assert.equal(R.suggestedWeek({ workouts: [], meals: [] }, '2026-12-28'), '2026-12-28');
});
