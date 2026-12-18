const APP_BASE = new URL(".", self.location.href).pathname;
const APP_CACHE = "cardio-voice-app-v15";
const TTS_CACHE = "cardio-voice-tts-sherpa-v1";
const APP_FILES = [APP_BASE, APP_BASE + "index.html", APP_BASE + "manifest.webmanifest"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key =>
        (key.startsWith("cardio-voice-app-") && key !== APP_CACHE) ||
        key === "cardio-voice-v5" ||
        false
      ).map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Let model downloads use the browser network stack directly. Do not proxy
  // large same-origin model files through the service worker.
  if (url.pathname.startsWith(APP_BASE + "tts-source/")) return;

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
  event.respondWith(
    caches.open(APP_CACHE).then(cache =>
      cache.match(event.request).then(cached =>
        cached || fetch(event.request).then(response => {
          if (response.ok) cache.put(event.request, response.clone());
          return response;
        }).catch(() => cache.match(APP_BASE + "index.html"))
      )
    )
  );
});
