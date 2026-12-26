// What a set records for each kind of exercise.
// `main` is the column that must be filled before a set can be marked as done.
export const KINDS = {
  reps: { name: 'Repeticiones', cols: ['Reps'], unit: 'reps', main: 0 },
  sec: { name: 'Segundos', cols: ['Segundos'], unit: 's', main: 0 },
  min: { name: 'Minutos', cols: ['Minutos'], unit: 'min', main: 0 },
  swim: { name: 'Metros y tiempo', cols: ['Metros', 'Minutos'], unit: 'm', main: 0 },
  weight: { name: 'Peso y reps', cols: ['kg', 'Reps'], unit: 'kg', main: 1 },
};

export const PLACES = ['Casa', 'Piscina', 'Aire libre'];

// `start` holds the values suggested the first time. 0 means "leave it empty".
const home = (id, name, kind, start) => ({ id, name, place: 'Casa', kind, start });
const pool = (id, name, kind, start) => ({ id, name, place: 'Piscina', kind, start });

export const BUILT_IN = [
  home('squat', 'Sentadillas', 'reps', [12]),
  home('pushup', 'Flexiones', 'reps', [8]),
  home('lunge', 'Zancadas', 'reps', [12]),
  home('plank', 'Plancha', 'sec', [30]),
  home('bridge', 'Puente de glúteo', 'reps', [15]),
  home('kickback', 'Patada de glúteo', 'reps', [15]),
  home('bicycle', 'Abdominales bicicleta', 'reps', [20]),
  home('side', 'Plancha lateral', 'sec', [20]),
  home('climber', 'Escaladores', 'sec', [30]),
  home('dips', 'Fondos en silla', 'reps', [8]),
  home('superman', 'Superman', 'reps', [12]),
  home('wallsit', 'Sentadilla en la pared', 'sec', [30]),
  home('jacks', 'Jumping jacks', 'sec', [30]),
  home('burpee', 'Burpees', 'reps', [6]),
  home('press', 'Press de hombro con mancuernas', 'weight', [0, 10]),
  home('row', 'Remo con mancuerna', 'weight', [0, 10]),
  home('stretch', 'Estiramientos', 'min', [5]),
  pool('crawl', 'Crol', 'swim', [100, 0]),
  pool('breast', 'Braza', 'swim', [50, 0]),
  pool('back', 'Espalda', 'swim', [50, 0]),
  pool('fly', 'Mariposa', 'swim', [25, 0]),
  pool('kick', 'Patada con tabla', 'swim', [50, 0]),
  pool('pull', 'Brazos con pull buoy', 'swim', [50, 0]),
  pool('aqua', 'Correr en el agua', 'min', [5]),
  pool('aquagym', 'Aquagym', 'min', [10]),
];

const items = (sets, ...ids) => ids.map((exerciseId) => ({ exerciseId, sets }));

export const STARTER_ROUTINES = [
  { id: 'full-body', name: 'Cuerpo entero', place: 'Casa', items: items(3, 'squat', 'pushup', 'lunge', 'plank') },
  { id: 'core', name: 'Core y glúteo', place: 'Casa', items: items(3, 'bridge', 'bicycle', 'side') },
  { id: 'easy-pool', name: 'Piscina suave', place: 'Piscina', items: items(2, 'crawl', 'breast', 'back', 'kick') },
];
