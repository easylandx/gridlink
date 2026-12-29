/* GridLink service worker: network first, cache as offline fallback */
const CACHE = 'gridlink-v14';
const CORE = [
  '/gridlink/',
  '/gridlink/index.html',
  '/gridlink/manifest.webmanifest',
  '/gridlink/favicon.png',
  '/gridlink/apple-touch-icon.png',
  '/gridlink/icon.svg',
  '/gridlink/icon-192.png',
  '/gridlink/icon-512.png',
  '/gridlink/icon-maskable-192.png',
  '/gridlink/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Only remove old GridLink caches: other apps share this origin
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(k => k.startsWith('gridlink-') && k !== CACHE)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.href.startsWith(self.registration.scope);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return;

  e.respondWith(
    fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}));
      }
      return res;
    }).catch(() => caches.match(req).then(hit =>
      hit || (req.mode === 'navigate' ? caches.match('/gridlink/') : Response.error())))
  );
});
