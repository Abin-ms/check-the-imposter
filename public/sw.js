/* Cache only this app's static shell. Never cache user uploads or generated results. */
const CACHE_NAME = "check-the-imposter-static-v1";
const APP_SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// Same-origin GET only; user-selected files are never network requests.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Restrict caching to static app resources. In particular, do not cache JSON,
  // form submissions, or arbitrary same-origin data endpoints.
  const staticDestination = ["document", "script", "style", "image", "font"].includes(request.destination);
  const staticExtension = /\\.(?:js|css|svg|webmanifest|woff2?)$/i.test(url.pathname);
  if (!staticDestination && !staticExtension) return;

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request).then((response) => {
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match("./index.html")))
  );
});