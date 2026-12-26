// Actions that several screens share.
import { buildSession } from './logic.js';
import { getState, update } from './store.js';
import { go, toast } from './ui.js';

/** Starts a workout from { name, routineId, items }, unless one is already in progress. */
export function startWorkout(plan) {
  const busy = getState().active;
  if (!busy) update((s) => ({ ...s, active: buildSession(plan, s, Date.now()) }));
  go('sesion');
  // Changing screen clears the messages, so wait until it has changed.
  if (busy) setTimeout(() => toast('Ya tienes un entreno en marcha.'), 50);
}

export const startRoutine = (routine) => startWorkout({ name: routine.name, routineId: routine.id, items: routine.items });

export const changeSettings = (patch) => update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
