const APP_BASE = new URL(".", self.location.href).pathname;
const APP_CACHE = "cardio-voice-app-v120";
const TTS_CACHE = "cardio-voice-tts-parisa-v1";
const APP_FILES = [APP_BASE, APP_BASE + "index.html", APP_BASE + "manifest.webmanifest", APP_BASE + "syntax-engine.js", APP_BASE + "sts.html"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key =>
        (key.startsWith("cardio-voice-app-") && key !== APP_CACHE) ||
        key === "cardio-voice-v5"
      ).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(APP_BASE + "tts-source/") ||
      url.pathname.startsWith(APP_BASE + "tts-model/")) return;

  if (url.pathname.startsWith(APP_BASE + "tts-cache/")) {
    event.respondWith(
      caches.open(TTS_CACHE).then(cache =>
        cache.match(event.request).then(response =>
          response || new Response("Persian TTS asset is not cached yet.", { status: 404 })
        )
      )
    );
    return;
  }

  if (!url.pathname.startsWith(APP_BASE)) return;
  const isDocument = event.request.mode === "navigate" ||
    url.pathname === APP_BASE || url.pathname.endsWith(".html");
  event.respondWith(
    caches.open(APP_CACHE).then(async cache => {
      if (isDocument) {
        try {
          const response = await fetch(event.request, { cache: "no-store" });
          if (response.ok) {
            cache.put(event.request, response.clone());
            cache.put(APP_BASE + "index.html", response.clone());
          }
          return response;
        } catch {
          return (await cache.match(event.request)) ||
            (await cache.match(APP_BASE + "index.html")) ||
            new Response("صفحه در دسترس نیست؛ اتصال اینترنت را بررسی کنید.", { status: 503 });
        }
      }
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    })
  );
});