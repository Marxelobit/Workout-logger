// Pure functions of the weekly recap: no screen, no storage. Covered by tests/recap.test.js.
import { countSets, dayKey, plain, recordsIn, trainedDays, weekKeys } from './logic.js';
import { countRates, dayTime, shiftDay } from './meals.js';

const weekOf = (key) => weekKeys(dayTime(key));
const sum = (list) => list.reduce((total, n) => total + n, 0);

/* ---------- Exercise ---------- */

/** What was done of each exercise, the one with most sets first. With weights, the amount is the repetitions. */
function exerciseTotals(workouts) {
  const found = new Map();
  for (const e of workouts.flatMap((w) => w.exercises)) {
    const entry = found.get(e.exerciseId) ?? { exerciseId: e.exerciseId, name: e.name, kind: e.kind, sets: 0, amount: 0 };
    entry.sets += e.sets.length;
    entry.amount += sum(e.sets.map((set) => set[e.kind === 'weight' ? 1 : 0]));
    found.set(e.exerciseId, entry);
  }
  return [...found.values()].sort((a, b) => b.sets - a.sets);
}

/** Records broken during the week. If one was broken twice, it goes from the first mark to the last one. */
function weekRecords(week, all) {
  const oldestFirst = [...week].sort((a, b) => a.startedAt - b.startedAt);
  const found = new Map();
  for (const r of oldestFirst.flatMap((w) => recordsIn(w, all))) {
    const key = `${r.kind} ${r.name}`;
    found.set(key, { ...r, before: found.get(key)?.before ?? r.before });
  }
  return [...found.values()];
}

/* ---------- Food ---------- */

/** The meal written down most often, if it was at least twice. */
function mostRepeated(meals) {
  const found = new Map();
  for (const m of meals) {
    const key = plain(m.text);
    found.set(key, { text: m.text, count: (found.get(key)?.count ?? 0) + 1 });
  }
  const top = [...found.values()].sort((a, b) => b.count - a.count)[0];
  return top?.count > 1 ? top : null;
}

/** Position in the week of the day with most healthy meals, or null if there is no clear one. */
function healthiestDay(meals, days) {
  const good = days.map((key) => countRates(meals, [key]).good), most = Math.max(...good);
  return most > 1 && good.filter((n) => n === most).length === 1 ? good.indexOf(most) : null;
}

/* ---------- The recap ---------- */

/** Everything the recap shows about the week that contains the day `key`. */
export function buildRecap({ workouts, meals }, key) {
  const days = weekOf(key);
  const trained = workouts.filter((w) => days.includes(dayKey(w.startedAt)));
  const eaten = meals.filter((m) => days.includes(m.day));
  const rates = countRates(eaten, days);
  const exercises = exerciseTotals(trained);
  return {
    days,
    empty: !trained.length && !eaten.length,
    trainedDays: trainedDays(trained, dayTime(key)),
    workouts: trained.length,
    seconds: sum(trained.map((w) => w.durationSec)),
    sets: sum(trained.map((w) => countSets(w.exercises))),
    metres: sum(exercises.filter((e) => e.kind === 'swim').map((e) => e.amount)),
    exercises,
    records: weekRecords(trained, workouts),
    meals: eaten.length,
    rates,
    unrated: eaten.length - rates.total,
    healthyShare: rates.total ? Math.round((100 * rates.good) / rates.total) : null,
    snacks: eaten.filter((m) => m.moment === 'Pica-pica').length,
    repeated: mostRepeated(eaten),
    healthiestDay: healthiestDay(eaten, days),
  };
}

/** The first day that has something written down, or null. */
export function firstDay({ workouts, meals }) {
  const days = [...workouts.map((w) => dayKey(w.startedAt)), ...meals.map((m) => m.day)].sort();
  return days[0] ?? null;
}

/* ---------- Which week to offer ---------- */

const hasData = (state, key) => !buildRecap(state, key).empty;

/** Monday of the week to open. On Monday and Tuesday, last week is more interesting than the one just started. */
export function suggestedWeek(state, today) {
  const position = weekOf(today).indexOf(today), last = shiftDay(today, -7);
  return weekOf(position < 2 && hasData(state, last) ? last : today)[0];
}

/** The home screen offers the recap when a week ends: Sunday, Monday and Tuesday. */
export function showsOnHome(state, today) {
  const week = suggestedWeek(state, today);
  const ending = weekOf(today).indexOf(today) === 6 || week !== weekOf(today)[0];
  return ending && hasData(state, week);
}
