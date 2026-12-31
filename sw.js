/* Guarda el juego en el teléfono para que funcione sin internet.
   Muestra siempre la copia guardada y, si hay internet, la actualiza para la próxima vez. */
const CACHE = 'domino-v22';
const FILES = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
  './arms/abuelo.webp', './arms/ana.webp', './arms/pepe.webp', './arms/carmen.webp', './arms/luis.webp',
  './arms/abuela.webp', './arms/sombrero.webp', './arms/gorra.webp', './arms/flequillo.webp', './arms/abuelo-1.webp',
  './arms/abuelo-2.webp', './arms/abuelo-3.webp', './arms/ana-0.webp', './arms/pepe-0.webp', './arms/carmen-0.webp',
  './arms/luis-0.webp',
  './faces/abuelo.webp', './faces/ana.webp', './faces/pepe.webp', './faces/carmen.webp', './faces/luis.webp',
  './faces/abuela.webp', './faces/sombrero.webp', './faces/gorra.webp', './faces/flequillo.webp'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then((res) => {
      if (res && res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(fresh); return cached; }
    const res = await fresh;
    return res || cache.match('./index.html');
  }));
});
