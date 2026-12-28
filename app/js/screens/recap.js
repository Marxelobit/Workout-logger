import { html, useState } from '../../vendor/preact-htm.js';
import { KINDS } from '../exercises.js';
import { formatNumber, weekKeys } from '../logic.js';
import { RATES, dayTime, shiftDay } from '../meals.js';
import { buildRecap, firstDay, suggestedWeek } from '../recap.js';
import { useStore } from '../store.js';
import { DAYS, Flower, Icon, TrainedWeek, go, useToday } from '../ui.js';
import { RatedDays } from './meals.js';

const FEW = 5;
const shortDay = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const mondayOf = (key) => weekKeys(dayTime(key))[0];
const count = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;

function formatTime(seconds) {
  const minutes = Math.round(seconds / 60), h = Math.floor(minutes / 60), m = minutes % 60;
  return [h > 0 && `${h} h`, (m > 0 || h === 0) && `${m} min`].filter(Boolean).join(' ');
}

function formatAmount({ kind, amount }) {
  if (kind === 'sec' && amount >= 60) return `${Math.floor(amount / 60)} min${amount % 60 ? ` ${formatNumber(amount % 60)} s` : ''}`;
  return `${formatNumber(amount)} ${kind === 'weight' ? 'reps' : KINDS[kind].unit}`;
}

function headline(recap, goal, current) {
  const days = recap.trainedDays.filter(Boolean).length;
  if (days >= goal) return ['¡Flor completa!', `${count(days, 'día', 'días')} de ejercicio. Objetivo cumplido.`];
  if (days) return [`${count(days, 'día', 'días')} de ejercicio`, current ? 'Y la semana aún no ha terminado.' : 'Cada día que te has movido cuenta.'];
  if (recap.empty) return [current ? 'Semana por estrenar' : 'Semana en blanco', current ? 'Lo que apuntes irá saliendo aquí.' : 'No apuntaste nada esa semana.'];
  return ['Semana tranquila', 'Sin entrenos, pero con tu diario de comidas.'];
}

function Exercise({ recap, today }) {
  const [all, setAll] = useState(false);
  const { exercises, records } = recap;
  return html`
    <section class="card">
      <h2>Ejercicio hecho</h2>
      <div class="stats">
        <div>${recap.workouts}<small>${recap.workouts === 1 ? 'Entreno' : 'Entrenos'}</small></div>
        <div>${formatTime(recap.seconds)}<small>En total</small></div>
        ${recap.metres > 0 ? html`<div>${formatNumber(recap.metres)} m<small>Nadados</small></div>` : html`<div>${recap.sets}<small>${recap.sets === 1 ? 'Serie' : 'Series'}</small></div>`}
      </div>
      <${TrainedWeek} days=${recap.trainedDays} today=${recap.days.indexOf(today)} />
      ${exercises.slice(0, all ? undefined : FEW).map((e) => html`
        <div key=${e.exerciseId} class="list-row"><strong>${e.name}</strong><span class="soft right">${formatAmount(e)}<span class="block">${count(e.sets, 'serie', 'series')}</span></span></div>`)}
      ${exercises.length > FEW && !all && html`<button class="secondary wide" onClick=${() => setAll(true)}>Ver los ${exercises.length} ejercicios</button>`}
      ${records.length > 0 && html`
        <h3>${records.length === 1 ? 'Nuevo récord' : 'Nuevos récords'}</h3>
        ${records.map((r) => html`<div key=${r.kind + r.name} class="list-row"><span>${r.name}</span><span class="right"><span class="soft">antes ${formatNumber(r.before)}, ahora </span><strong>${formatNumber(r.value)} ${KINDS[r.kind].unit}</strong></span></div>`)}`}
    </section>`;
}

function Food({ recap, meals }) {
  const { rates, repeated, snacks, unrated, healthiestDay } = recap;
  return html`
    <section class="card">
      <h2>Cómo has comido</h2>
      <p class="soft">${count(recap.meals, 'comida apuntada', 'comidas apuntadas')}${unrated > 0 && `, ${unrated} sin valorar`}</p>
      ${rates.total > 0 && html`
        <div class="rate-counts">${RATES.map((r) => html`<div key=${r.id} class=${`tag ${r.id}`}><strong>${rates[r.id]}</strong>${r.name}</div>`)}</div>
        <${RatedDays} meals=${meals} week=${recap.days} />`}
      ${healthiestDay !== null && html`<div class="list-row"><span>Tu día más healthy</span><strong>${DAYS[healthiestDay]}</strong></div>`}
      ${repeated && html`<div class="list-row"><span>Lo que más has repetido</span><strong class="right">${repeated.text}, <span class="nowrap">${repeated.count} veces</span></strong></div>`}
      ${snacks > 0 && html`<div class="list-row"><span>Pica-pica</span><strong>${count(snacks, 'vez', 'veces')}</strong></div>`}
    </section>`;
}

/** Only for finished weeks: half a week against a whole one would always look worse. */
function Comparison({ recap, before }) {
  const days = (r) => r.trainedDays.filter(Boolean).length;
  const rows = [
    (recap.workouts > 0 || before.workouts > 0) && ['Días de ejercicio', days(before), days(recap)],
    (recap.workouts > 0 || before.workouts > 0) && ['Tiempo', formatTime(before.seconds), formatTime(recap.seconds)],
    recap.healthyShare !== null && before.healthyShare !== null && ['Comidas healthy', `${before.healthyShare} %`, `${recap.healthyShare} %`],
  ].filter(Boolean);
  if (!rows.length) return null;
  return html`
    <section class="card">
      <h2>Comparado con la semana anterior</h2>
      <table class="compare">
        <thead><tr><th scope="col"><span class="soft">Semana</span></th><th scope="col">Anterior</th><th scope="col">Esta</th></tr></thead>
        <tbody>${rows.map(([name, old, now]) => html`<tr key=${name}><th scope="row">${name}</th><td>${old}</td><td>${now}</td></tr>`)}</tbody>
      </table>
    </section>`;
}

export function Recap({ start }) {
  const state = useStore();
  const today = useToday(), thisWeek = mondayOf(today);
  const [monday, setMonday] = useState(() => (/^\d{4}-\d{2}-\d{2}$/.test(start) && start <= today ? mondayOf(start) : thisWeek));
  const recap = buildRecap(state, monday), before = buildRecap(state, shiftDay(monday, -7));
  const current = monday === thisWeek, goal = state.settings.weeklyGoal;
  const [title, text] = headline(recap, goal, current);
  return html`
    <main class="scroll recap">
      <header class="hero">
        <div class="date">Tu recap semanal</div>
        <div class="row week-nav">
          <button class="icon" aria-label="Semana anterior" disabled=${monday <= (firstDay(state) ?? today)} onClick=${() => setMonday(shiftDay(monday, -7))}><${Icon} name="left" /></button>
          <span aria-live="polite">${current ? 'Esta semana, hasta hoy' : `${shortDay.format(dayTime(recap.days[0]))} a ${shortDay.format(dayTime(recap.days[6]))}`}</span>
          <button class="icon" aria-label="Semana siguiente" disabled=${current} onClick=${() => setMonday(shiftDay(monday, 7))}><${Icon} name="right" /></button>
        </div>
        <div class="row"><div class="grow"><h1>${title}</h1><p>${text}</p></div><${Flower} done=${recap.trainedDays.filter(Boolean).length} goal=${goal} /></div>
      </header>
      <div class="content">
        ${recap.workouts > 0 && html`<${Exercise} key=${monday} recap=${recap} today=${today} />`}
        ${recap.meals > 0 && html`<${Food} recap=${recap} meals=${state.meals} />`}
        ${!current && !recap.empty && !before.empty && html`<${Comparison} recap=${recap} before=${before} />`}
      </div>
    </main>`;
}

/** Way in to the recap, for the home and progress screens. */
export function RecapCard() {
  const state = useStore();
  const today = useToday();
  if (firstDay(state) === null) return null;
  const week = suggestedWeek(state, today);
  return html`
    <button class="card recap-link" onClick=${() => go(`recap-${week}`)}>
      <span class="grow"><h2>Tu recap semanal</h2><span class="soft">${week === mondayOf(today) ? 'Cómo va esta semana' : 'Mira cómo fue la semana pasada'}</span></span>
      <${Icon} name="right" />
    </button>`;
}
