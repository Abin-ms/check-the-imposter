// Caches only the app's own build files. Uploaded files are read in memory and never reach here.
const PREFIX = 'imposter:' + self.registration.scope + ':';
const CACHE = PREFIX + '__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));

// A new version takes over once all old tabs are closed.
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim())
));

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) =>
    (await c.match(request, { ignoreSearch: true, ignoreVary: true })) ||
    (request.mode === 'navigate' && (await c.match('./'))) ||
    fetch(request)));
});
