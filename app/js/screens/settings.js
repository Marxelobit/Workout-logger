import { html, useRef, useState } from '../../vendor/preact-htm.js';
import { changeSettings } from '../actions.js';
import { dayKey, readBackup } from '../logic.js';
import { DEFAULTS, getState, update, useStore } from '../store.js';
import { Chips, Sheet, Stepper, go, toast } from '../ui.js';

/** Opens the iOS share sheet ("Save to Files"), or downloads the file where sharing is not available. */
async function exportBackup() {
  const { active, ...data } = getState();
  const file = new File([JSON.stringify(data)], `flor-${dayKey(Date.now())}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const count = (list, one, many) => `${list.length} ${list.length === 1 ? one : many}`;
const contents = ({ workouts, routines, meals }) => `${count(workouts, 'entreno', 'entrenos')}, ${count(routines, 'rutina', 'rutinas')} y ${count(meals, 'comida', 'comidas')}`;

function Backup() {
  const input = useRef(null);
  const [backup, setBackup] = useState(null);
  const choose = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    let data = null;
    try { data = readBackup(JSON.parse(await file.text()), DEFAULTS); } catch { /* not a JSON file */ }
    if (data) setBackup(data); else toast('Este archivo no es una copia válida.');
  };
  const restore = () => { update(() => backup); setBackup(null); toast('Copia recuperada.'); };
  return html`
    <section class="card stack">
      <div><h2>Copia de seguridad</h2><div class="soft">Tus datos solo están en este móvil. Guarda una copia de vez en cuando, por ejemplo en iCloud Drive.</div></div>
      <button class="secondary" onClick=${exportBackup}>Guardar copia</button>
      <button class="outline" onClick=${() => input.current.click()}>Recuperar una copia</button>
      <input ref=${input} type="file" accept=".json,application/json" hidden onChange=${choose} />
      ${backup && html`
        <${Sheet} title="Recuperar copia" onClose=${() => setBackup(null)}>
          <p>La copia tiene ${contents(backup)}. Sustituirá todo lo que hay ahora en este móvil: ${contents(getState())}.</p>
          <button class="primary" onClick=${restore}>Sustituir mis datos</button>
        <//>`}
    </section>`;
}

export function Settings() {
  const { settings } = useStore();
  return html`
    <main class="scroll content top">
      <div><button class="link back" onClick=${() => go('hoy')}>Volver</button><h1>Ajustes</h1></div>
      <section class="card row">
        <div><h2>Días por semana</h2><div class="soft">Tu objetivo. Llena la flor.</div></div>
        <${Stepper} label="Días de entreno por semana" value=${settings.weeklyGoal} min=${1} max=${7} onChange=${(weeklyGoal) => changeSettings({ weeklyGoal })} />
      </section>
      <section class="card stack">
        <h2>Descanso entre series</h2>
        <${Chips} label="Descanso entre series" options=${[[0, 'Sin'], [30, '30 s'], [60, '1 min'], [90, '1:30'], [120, '2 min']]} value=${settings.rest} onPick=${(rest) => changeSettings({ rest })} />
      </section>
      <section class="card row">
        <div><h2>Sonido</h2><div class="soft">Una campanita al marcar cada serie</div></div>
        <button class="switch" role="switch" aria-checked=${settings.sound} aria-label="Sonido" onClick=${() => changeSettings({ sound: !settings.sound })}><span /></button>
      </section>
      <${Backup} />
    </main>`;
}
