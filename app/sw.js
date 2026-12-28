// Service worker: keeps a copy of the app on the phone so that it opens without a connection.
// The next two lines are written by tools/release.py. Run it before every upload.
const VERSION = '8bd06eb6f3d2';
const FILES = ["./", "css/app.css", "fonts/figtree.woff2", "fonts/quicksand.woff2", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "js/actions.js", "js/exercises.js", "js/logic.js", "js/main.js", "js/meals.js", "js/recap.js", "js/screens/done.js", "js/screens/home.js", "js/screens/meals.js", "js/screens/progress.js", "js/screens/recap.js", "js/screens/routines.js", "js/screens/session.js", "js/screens/settings.js", "js/store.js", "js/ui.js", "manifest.webmanifest", "vendor/preact-htm.js"];

const CACHE = `flor-${VERSION}`;

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's own cache, so a new version never mixes old files.
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((n) => n.startsWith('flor-') && n !== CACHE).map((n) => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const wanted = request.mode === 'navigate' ? './' : request;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(wanted)).then((saved) => saved ?? fetch(request)));
});
