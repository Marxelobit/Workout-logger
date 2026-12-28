# Flor

PWA para entrenar en casa y en la piscina, con un diario de comidas sin calorías. El nombre es provisional.

## Estructura

```
app/                  lo que se sube al hosting (y nada más)
  index.html          página única
  manifest.webmanifest  nombre, colores e iconos al instalarla
  sw.js               service worker: hace que funcione sin conexión
  css/app.css         todos los estilos; los colores están arriba
  js/main.js          arranque, pestañas y cambio de pantalla
  js/store.js         único archivo que sabe dónde se guardan los datos
  js/logic.js         cálculos puros: semanas, récords, sesiones, copias
  js/exercises.js     lista de ejercicios y rutinas iniciales
  js/meals.js         cálculos puros del diario de comidas
  js/recap.js         cálculos puros del recap semanal
  js/ui.js            piezas compartidas (flor, botones, paneles, sonido)
  js/actions.js       acciones compartidas
  js/screens/         una pantalla por archivo
  vendor/             Preact + htm, copiado para no depender de internet
tests/                pruebas de los cálculos
tools/release.py      sella la versión (lo ejecuta GitHub al publicar)
```

## Probarla en el ordenador

```
python3 -m http.server 8000 --directory app
```

Abre http://localhost:8000. Las pruebas (Node 22 o posterior): `npm test`.
Si cambias código y sigues viendo lo anterior, ejecuta `python3 tools/release.py` y recarga dos veces: el service worker sirve la copia guardada.

## Publicar una versión

Cada push a `main` pasa las pruebas y publica `app/` en GitHub Pages (`.github/workflows/publish.yml`). La versión se sella sola.
La app queda en https://marxelobit.github.io/Workout-logger/

En el iPhone, abre esa dirección en Safari y elige Compartir, "Añadir a pantalla de inicio". Las versiones nuevas se descargan al abrir la app y se ven la siguiente vez que se abre.

Mantén siempre la misma dirección: los datos van ligados a ella. Para cambiar de dirección o de móvil, usa Ajustes, "Guardar copia" y "Recuperar una copia".

## Decisiones

- **JavaScript y no Python.** Una app que funciona sin conexión se ejecuta en el navegador del móvil, y ahí Python no corre de forma nativa. Python queda para las herramientas y para el servidor de notificaciones de la fase 4.
- **Sin paso de compilación.** Lo que ves en `app/` es lo que se ejecuta.
- **Datos en `localStorage`.** Una sola usuaria y poco volumen. Si algún día hay cuentas o fotos, cambia `store.js`.
- **Añadir datos nuevos no cambia `version`.** Lo que falte en un móvil o en una copia antigua se rellena con `DEFAULTS`, así una actualización nunca borra entrenos.
- **El recap semanal también se calcula del historial.** Funciona con las semanas ya pasadas y no guarda nada nuevo. Usa el objetivo de días actual, también para semanas anteriores.
- **Los récords y la flor se calculan del historial**, no se guardan aparte. Así, borrar o corregir un entreno siempre cuadra.
