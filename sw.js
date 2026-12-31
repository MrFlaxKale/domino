/* Guarda el juego en el teléfono para que funcione sin internet.
   Muestra siempre la copia guardada y, si hay internet, la actualiza para la próxima vez.
   Los dibujos van aparte, porque pesan casi todo: así una versión nueva del juego no los vuelve a bajar.
   Si se redibuja alguno, hay que subir el número de DIBUJOS. */
const CACHE = 'domino-v23';
const DIBUJOS = 'domino-dibujos-1';
const FILES = ['./', './index.html', './styles.css', './app.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
// Cada personaje: su cara y su brazo en los cuatro sitios (el de su sitio de siempre no lleva número)
const PEOPLE = { abuelo: 0, ana: 2, pepe: 1, carmen: 2, luis: 3, abuela: 0, sombrero: 0, gorra: 0, flequillo: 0 };
const DRAWINGS = Object.entries(PEOPLE).flatMap(([who, home]) =>
  [`./faces/${who}.webp`, ...[0, 1, 2, 3].map((s) => `./arms/${who}${s === home ? '' : `-${s}`}.webp`)]);

const fresh = (f) => new Request(f, { cache: 'reload' });
async function saveDrawings() {
  const cache = await caches.open(DIBUJOS);
  // Uno a uno: si la conexión se corta, lo ya bajado se queda. Lo que falte se baja al usarlo
  await Promise.all(DRAWINGS.map(async (f) => { if (!(await cache.match(f))) await cache.add(fresh(f)).catch(() => {}); }));
}
self.addEventListener('install', (e) => {
  e.waitUntil(Promise.all([caches.open(CACHE).then((c) => c.addAll(FILES.map(fresh))), saveDrawings()]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== DIBUJOS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const drawing = /\/(arms|faces)\//.test(e.request.url);
  e.respondWith(caches.open(drawing ? DIBUJOS : CACHE).then(async (cache) => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    if (cached && drawing) return cached;
    const update = fetch(e.request).then((res) => {
      if (res && res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => null);
    if (cached) { e.waitUntil(update); return cached; }
    const res = await update;
    return res || (drawing ? Response.error() : caches.match('./index.html'));
  }));
});
