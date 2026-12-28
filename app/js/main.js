import { html, render, useEffect, useState } from '../vendor/preact-htm.js';
import { didSaveFail, getState, useStore } from './store.js';
import { Icon, Toast, go } from './ui.js';
import { Done } from './screens/done.js';
import { Home } from './screens/home.js';
import { Meals } from './screens/meals.js';
import { Progress } from './screens/progress.js';
import { Recap } from './screens/recap.js';
import { Routines } from './screens/routines.js';
import { Session } from './screens/session.js';
import { Settings } from './screens/settings.js';

const TABS = [
  { id: 'hoy', name: 'Hoy', icon: 'home', screen: Home },
  { id: 'entreno', name: 'Entreno', icon: 'heart', screen: Routines },
  { id: 'comidas', name: 'Comidas', icon: 'food', screen: Meals },
  { id: 'progreso', name: 'Progreso', icon: 'bars', screen: Progress },
];

/** The part after # in the address says which screen to show, so the iOS back gesture works. */
function useScreen() {
  const read = () => location.hash.slice(1) || 'hoy';
  const [screen, setScreen] = useState(read);
  useEffect(() => {
    const change = () => setScreen(read());
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  return screen;
}

function App() {
  const { active } = useStore();
  const screen = useScreen();
  let content = null, tab = null; // `tab` is the one marked in the bar, or null to hide the bar
  if (screen === 'sesion' && active) content = html`<${Session} />`;
  else if (screen.startsWith('hecho-')) content = html`<${Done} id=${screen.slice(6)} />`;
  else if (screen === 'ajustes') content = html`<${Settings} />`;
  else if (screen.startsWith('recap-')) {
    content = html`<${Recap} key=${screen} start=${screen.slice(6)} />`;
    tab = 'progreso';
  } else {
    const { id, screen: Tab } = TABS.find((t) => t.id === screen) ?? TABS[0];
    content = html`<${Tab} key=${id} />`;
    tab = id;
  }
  return html`
    ${didSaveFail() && html`<div class="warning" role="alert">No se puede guardar en este móvil. Libera espacio o sal del modo privado.</div>`}
    ${content}
    ${tab && html`
      <nav aria-label="Principal">
        ${TABS.map((t) => html`<button key=${t.id} aria-current=${tab === t.id ? 'page' : 'false'} onClick=${() => go(t.id)}><${Icon} name=${t.icon} />${t.name}</button>`)}
      </nav>`}
    <${Toast} />`;
}

// Reopening the app in the middle of a workout goes straight back to it.
if (getState().active && !location.hash) history.replaceState(null, '', '#sesion');
render(html`<${App} />`, document.getElementById('app'));

// Offline support, and a request to the browser not to clear the data on its own.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
navigator.storage?.persist?.().catch(() => {});
