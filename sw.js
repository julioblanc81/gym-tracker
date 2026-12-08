const CACHE = 'gym-tracker-shell-v1.2.0';
const ASSETS = [
  './', './index.html', './css/styles.css', './js/app.js', './js/defaults.js',
  './js/model.js', './js/storage.js', './js/backup.js', './manifest.webmanifest',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './css/features.css',
  './js/catalog.js', './js/media.js', './js/cardio.js',
  './illustrations/chest-press.svg', './illustrations/seated-row.svg',
  './illustrations/lateral-raise.svg', './illustrations/triceps.svg', './illustrations/plank.svg',
  './illustrations/pulldown.svg', './illustrations/incline-press.svg', './illustrations/shoulder-press.svg',
  './illustrations/biceps.svg', './illustrations/bird-dog.svg', './illustrations/db-chest.svg',
  './illustrations/db-row.svg', './illustrations/seated-lateral.svg', './illustrations/db-triceps.svg',
  './illustrations/knee-plank.svg', './illustrations/db-incline.svg', './illustrations/db-shoulders.svg',
  './illustrations/hammer-curl.svg', './illustrations/dead-bug.svg', './illustrations/generic.svg'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Restrict deletion to our own app-shell caches. Personal data is never touched.
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('gym-tracker-shell-') && name !== CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(event.request, { ignoreSearch: true });
    if (cached) return cached;
    if (event.request.mode === 'navigate') return cache.match(new URL('./index.html', self.registration.scope));
    return fetch(event.request);
  })());
});
