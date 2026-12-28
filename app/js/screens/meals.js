import { html, useEffect, useState } from '../../vendor/preact-htm.js';
import { dayKey, plain, weekKeys } from '../logic.js';
import { RATES, STARTER_MOMENTS, countRates, dayTime, frequentMeals, groupDay, guessMoment, shiftDay, sortMeals, suggestTime } from '../meals.js';
import { getState, newId, update, useStore } from '../store.js';
import { Chips, ConfirmButton, Icon, LETTERS, Sheet, toast, useToday } from '../ui.js';

const longDay = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });

/** Writes down a new meal, or edits the one in `meal`. */
export function MealSheet({ meal, moment, day, onClose }) {
  const { meals, moments } = getState();
  const [draft, setDraft] = useState(() => {
    if (meal) return meal;
    const first = moment ?? guessMoment(Date.now());
    return { id: null, day, moment: first, time: suggestTime(first, day, Date.now()), text: '', rate: null };
  });
  const [ownTime, setOwnTime] = useState(!!meal); // once the time is chosen by hand, stop suggesting it
  const set = (patch) => setDraft((d) => {
    const next = { ...d, ...patch };
    return ownTime || patch.time ? next : { ...next, time: suggestTime(next.moment, next.day, Date.now()) };
  });
  const text = draft.text.trim();
  const names = [...new Set([...moments, draft.moment])];
  const frequent = meal ? [] : frequentMeals(meals, draft.moment, draft.text);

  const changeDay = (e) => {
    const key = e.target.value;
    if (key && key <= dayKey(Date.now())) set({ day: key });
    else e.target.value = draft.day;
  };
  const changeTime = (e) => {
    if (!e.target.value) { e.target.value = draft.time; return; }
    setOwnTime(true);
    set({ time: e.target.value.slice(0, 5) });
  };
  const save = (event) => {
    event.preventDefault();
    if (!text) return;
    const saved = { ...draft, text, id: draft.id ?? newId(), updatedAt: Date.now() };
    update((s) => ({ ...s, meals: sortMeals([...s.meals.filter((m) => m.id !== saved.id), saved]) }));
    onClose();
    toast(meal ? 'Cambios guardados.' : 'Apuntado.');
  };
  const remove = () => { update((s) => ({ ...s, meals: s.meals.filter((m) => m.id !== meal.id) })); onClose(); };

  return html`
    <${Sheet} title=${meal ? 'Editar comida' : '¿Qué has comido?'} keepOpen onClose=${onClose}>
      <form class="stack" onSubmit=${save}>
        <${Chips} label="Momento" options=${names.map((m) => [m, m])} value=${draft.moment} onPick=${(m) => set({ moment: m })} />
        <div class="field">
          <textarea id="meal-text" rows="2" maxlength="300" value=${draft.text} placeholder="Arroz con pollo y ensalada" aria-label="Qué has comido" onInput=${(e) => set({ text: e.target.value })}></textarea>
        </div>
        ${frequent.length > 0 && html`
          <div class="frequent" role="group" aria-label="Lo que sueles comer">
            ${frequent.map((f) => html`<button type="button" key=${f.text} class="chip" onClick=${() => set(f)}>${f.text}</button>`)}
          </div>`}
        <div class="field">¿Cómo lo valoras?
          <div class="rates" role="group" aria-label="Valoración">
            ${RATES.map((r) => html`<button type="button" key=${r.id} class=${`rate ${r.id}`} aria-pressed=${draft.rate === r.id} onClick=${() => set({ rate: draft.rate === r.id ? null : r.id })}>${r.name}</button>`)}
          </div>
        </div>
        <div class="two-fields">
          <label class="field">Día<input id="meal-day" type="date" value=${draft.day} max=${dayKey(Date.now())} onChange=${changeDay} /></label>
          <label class="field">Hora<input id="meal-time" type="time" value=${draft.time} onChange=${changeTime} /></label>
        </div>
        <button class="primary" disabled=${!text}>Guardar</button>
      </form>
      ${meal && html`<${ConfirmButton} class="link center" confirm="Toca otra vez para borrarla" onConfirm=${remove}>Borrar comida<//>`}
    <//>`;
}

/** Adds moments of the user's own, and removes them. Meals already written down are kept. */
function MomentsSheet({ onClose }) {
  const { moments } = useStore();
  const [text, setText] = useState('');
  const name = text.trim();
  const own = moments.filter((m) => !STARTER_MOMENTS.includes(m));
  const add = (event) => {
    event.preventDefault();
    if (!name) return;
    if (!moments.some((m) => plain(m) === plain(name))) update((s) => ({ ...s, moments: [...s.moments, name] }));
    onClose();
  };
  const remove = (moment) => update((s) => ({ ...s, moments: s.moments.filter((m) => m !== moment) }));
  return html`
    <${Sheet} title="Otro momento" onClose=${onClose}>
      <form class="stack" onSubmit=${add}>
        <label class="field">Nombre<input id="moment-name" value=${text} maxlength="40" autocomplete="off" placeholder="Media mañana, después de nadar…" onInput=${(e) => setText(e.target.value)} /></label>
        <button class="primary" disabled=${!name}>Añadir momento</button>
      </form>
      ${own.length > 0 && html`
        <div>
          ${own.map((m) => html`<div key=${m} class="list-row"><strong>${m}</strong><button type="button" class="quiet" aria-label=${`Quitar ${m}`} onClick=${() => remove(m)}>Quitar</button></div>`)}
        </div>
        <p class="soft">Si quitas un momento, lo que ya apuntaste en él se conserva.</p>`}
    <//>`;
}

function WeekSummary({ rates, current }) {
  if (!rates.total) return html`<p class="rate-title">${current ? 'Aún no has valorado ninguna comida esta semana' : 'Sin comidas valoradas esa semana'}</p>`;
  return html`
    <p class="rate-title">${rates.good} de ${rates.total} comidas healthy ${current ? 'esta' : 'esa'} semana</p>
    <div class="rate-bar" aria-hidden="true">${RATES.map((r) => rates[r.id] > 0 && html`<div key=${r.id} class=${r.id} style=${{ flexGrow: rates[r.id] }} />`)}</div>
    <div class="rate-legend">${RATES.map((r) => html`<span key=${r.id}><i class=${`dot ${r.id}`} />${rates[r.id]} ${r.low}</span>`)}</div>`;
}

export function Meals() {
  const { meals, moments } = useStore();
  const today = useToday();
  const [picked, setPicked] = useState(null); // null means today
  const [sheet, setSheet] = useState(null); // { type: 'meal' | 'moments', ... }
  // If the app stayed open overnight, go to the new day instead of writing on yesterday.
  useEffect(() => { setPicked(null); }, [today]);

  const day = picked ?? today;
  const week = weekKeys(dayTime(day)), current = week.includes(today);
  const moveWeek = (days) => {
    const next = shiftDay(day, days);
    setPicked(next >= today ? null : next);
  };
  const close = () => setSheet(null);
  return html`
    <main class="scroll">
      <header class="hero food">
        <h1>Lo que comes</h1>
        <div class="row week-nav">
          <button class="icon" aria-label="Semana anterior" onClick=${() => moveWeek(-7)}><${Icon} name="left" /></button>
          <span>${current ? 'Esta semana' : `${shortDay.format(dayTime(week[0]))} a ${shortDay.format(dayTime(week[6]))}`}</span>
          <button class="icon" aria-label="Semana siguiente" disabled=${current} onClick=${() => moveWeek(7)}><${Icon} name="right" /></button>
        </div>
        <div class="days">
          ${week.map((key, i) => html`
            <button key=${key} disabled=${key > today} aria-pressed=${key === day} aria-label=${longDay.format(dayTime(key))} onClick=${() => setPicked(key === today ? null : key)}>
              ${LETTERS[i]}<strong>${Number(key.slice(8))}</strong><i class=${meals.some((m) => m.day === key) ? 'has' : ''} />
            </button>`)}
        </div>
        <${WeekSummary} rates=${countRates(meals, week)} current=${current} />
      </header>
      <div class="content meals">
        ${groupDay(meals, moments, day).map((group) => html`
          <section key=${group.name} class="card meal-group">
            <div class="row"><h2>${group.name}</h2><button class="icon" aria-label=${`Añadir a ${group.name}`} onClick=${() => setSheet({ type: 'meal', moment: group.name })}><${Icon} name="plus" size=${22} width=${2.5} /></button></div>
            ${group.meals.map((m) => {
              const rate = RATES.find((r) => r.id === m.rate);
              return html`
                <button key=${m.id} class="meal" onClick=${() => setSheet({ type: 'meal', meal: m })}>
                  <span class="time">${m.time}</span>
                  <span class="grow">${m.text}<span class="block"><span class=${`tag ${m.rate ?? ''}`}>${rate ? rate.name : 'Sin valorar'}</span></span></span>
                </button>`;
            })}
          </section>`)}
        <button class="outline" onClick=${() => setSheet({ type: 'moments' })}>Añadir otro momento</button>
      </div>
      ${sheet?.type === 'meal' && html`<${MealSheet} meal=${sheet.meal} moment=${sheet.moment} day=${day} onClose=${close} />`}
      ${sheet?.type === 'moments' && html`<${MomentsSheet} onClose=${close} />`}
    </main>`;
}

/** One block per rated meal, stacked by day. */
export function RatedDays({ meals, week }) {
  const rates = countRates(meals, week);
  return html`
    <div class="eat-days" role="img" aria-label=${`Comidas valoradas por día: ${RATES.map((r) => `${rates[r.id]} ${r.low}`).join(', ')}`}>
      ${week.map((key, i) => {
        const day = countRates(meals, [key]);
        return html`<div key=${key}>${['junk', 'mid', 'good'].flatMap((id) => Array.from({ length: day[id] }, (_, n) => html`<i key=${id + n} class=${id} />`))}<span>${LETTERS[i]}</span></div>`;
      })}
    </div>`;
}

/** Card for the progress screen. */
export function EatingWeek() {
  const { meals } = useStore();
  const week = weekKeys(dayTime(useToday())), rates = countRates(meals, week);
  if (!rates.total) return null;
  return html`
    <section class="card">
      <h2>Cómo comes esta semana</h2>
      <${RatedDays} meals=${meals} week=${week} />
      <div class="rate-legend">${RATES.map((r) => html`<span key=${r.id}><i class=${`dot ${r.id}`} />${rates[r.id]} ${r.low}</span>`)}</div>
    </section>`;
}
