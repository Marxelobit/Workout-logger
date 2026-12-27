// Pure functions of the food diary: no screen, no storage. Covered by tests/meals.test.js.
import { dayKey, plain } from './logic.js';

export const RATES = [
  { id: 'good', name: 'Healthy', low: 'healthy' },
  { id: 'mid', name: 'Normal', low: 'normal' },
  { id: 'junk', name: 'Comida basura', low: 'comida basura' },
];

// The moments that are always there, with the time suggested when a meal is written down later.
const USUAL_TIME = { Desayuno: '09:00', Comida: '14:00', Merienda: '18:00', Cena: '21:00', 'Pica-pica': null };
export const STARTER_MOMENTS = Object.keys(USUAL_TIME);

/* ---------- Dates ---------- */

const two = (n) => String(n).padStart(2, '0');

/** Noon avoids surprises on the days when the clock changes. */
export function dayTime(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

export function shiftDay(key, days) {
  const d = new Date(dayTime(key));
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

/* ---------- Writing a meal ---------- */

export function guessMoment(now) {
  const h = new Date(now).getHours();
  return h < 12 ? 'Desayuno' : h < 17 ? 'Comida' : h < 20 ? 'Merienda' : 'Cena';
}

/** The current time if the meal is probably happening now. Otherwise, the usual time for that moment. */
export function suggestTime(moment, day, now) {
  const d = new Date(now), current = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const usual = Object.hasOwn(USUAL_TIME, moment) ? USUAL_TIME[moment] : null;
  return !usual || (day === dayKey(now) && moment === guessMoment(now)) ? current : usual;
}

/** Newest first. */
export const sortMeals = (meals) => [...meals].sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`));

/** Meals to repeat with one tap: first those of this moment, then the most repeated. `meals` comes newest first. */
export function frequentMeals(meals, moment, query = '', limit = 6) {
  const found = new Map();
  for (const m of meals) {
    const key = plain(m.text);
    const entry = found.get(key) ?? { text: m.text, rate: m.rate, here: 0, count: 0 };
    entry.count += 1;
    if (m.moment === moment) entry.here += 1;
    found.set(key, entry);
  }
  const wanted = plain(query.trim());
  return [...found]
    .filter(([key]) => key.includes(wanted) && key !== wanted)
    .map(([, entry]) => entry)
    .sort((a, b) => b.here - a.here || b.count - a.count)
    .slice(0, limit)
    .map(({ text, rate }) => ({ text, rate }));
}

/* ---------- Reading the diary ---------- */

/** One group per moment, in order. Meals whose moment was removed keep their own group. */
export function groupDay(meals, moments, day) {
  const today = meals.filter((m) => m.day === day).sort((a, b) => a.time.localeCompare(b.time));
  const names = [...new Set([...moments, ...today.map((m) => m.moment)])];
  return names.map((name) => ({ name, meals: today.filter((m) => m.moment === name) }));
}

/** How many meals of these days have each rating. Meals without a rating are left out. */
export function countRates(meals, days) {
  const wanted = new Set(days);
  const rated = meals.filter((m) => m.rate && wanted.has(m.day));
  const count = (id) => rated.filter((m) => m.rate === id).length;
  return { total: rated.length, good: count('good'), mid: count('mid'), junk: count('junk') };
}

/* ---------- Saved data ---------- */

const isText = (x) => typeof x === 'string' && x.trim() !== '';

export const validMeal = (m) => !!m && typeof m === 'object' && isText(m.id) && isText(m.moment) && isText(m.text)
  && /^\d{4}-\d{2}-\d{2}$/.test(m.day) && dayKey(dayTime(m.day)) === m.day
  && /^([01]\d|2[0-3]):[0-5]\d$/.test(m.time)
  && (m.rate === null || RATES.some((r) => r.id === m.rate));

export const validMoments = (list) => Array.isArray(list) && list.every(isText);
