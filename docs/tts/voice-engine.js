(() => {
  "use strict";

  const SOURCE_BASE = new URL("./tts-source/", document.baseURI).href;
  const MODEL_BASE = new URL("./tts-model/", document.baseURI).href;
  const CACHE_NAME = "cardio-voice-tts-sherpa-v2";
  const ASSETS = [
    { name: "sherpa-onnx-wasm-main-tts.wasm", size: 14370739, base: SOURCE_BASE },
    { name: "piper-phonemize-wasm-main.data", size: 17991651, base: SOURCE_BASE },
    { name: "piper-phonemize-wasm-main.wasm", size: 383743, base: SOURCE_BASE },
    { name: "model.onnx", size: 18583486, base: MODEL_BASE },
    { name: "tokens.txt", size: 940, base: MODEL_BASE }
  ];
  const TOTAL_BYTES = ASSETS.reduce((sum, asset) => sum + asset.size, 0);
  const PURGE_NAMES = new Set([
    "sherpa-onnx-wasm-main-tts.data",
    "sherpa-onnx-wasm-main-tts.wasm",
    "piper-phonemize-wasm-main.data",
    "piper-phonemize-wasm-main.wasm",
    "model.onnx",
    "tokens.txt"
  ]);

  let engineReady = false;
  let piperReadyPromise = null;
  let workerReadyPromise = null;
  let worker = null;
  let pendingSpeech = null;
  let audioContext = null;

  function setStatus(message) {
    const node = document.getElementById("ttsStatus");
    if (node) node.textContent = message;
  }

  function setProgress(percent) {
    const bar = document.getElementById("ttsProgress");
    if (bar) bar.value = Math.max(0, Math.min(100, percent));
  }

  function cacheKey(name) {
    return new Request(new URL("./tts-cache/" + name, document.baseURI).href);
  }

  async function ensureServiceWorker() {
    if (!("serviceWorker" in navigator) || !("caches" in window)) {
      throw new Error("این مرورگر ذخیره‌سازی آفلاین لازم را پشتیبانی نمی‌کند.");
    }
    await navigator.serviceWorker.register("./sw.js");
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => {
        const finish = () => {
          navigator.serviceWorker.removeEventListener("controllerchange", finish);
          resolve();
        };
        navigator.serviceWorker.addEventListener("controllerchange", finish, { once: true });
        if (navigator.serviceWorker.controller) finish();
      });
    }
  }

  async function getCache() {
    await ensureServiceWorker();
    return caches.open(CACHE_NAME);
  }

  async function hasAllAssets() {
    const cache = await getCache();
    for (const asset of ASSETS) {
      if (!(await cache.match(cacheKey(asset.name)))) return false;
    }
    return true;
  }

  async function purgeExactSherpaAssets() {
    const cacheNames = await caches.keys();
    let removed = 0;
    for (const cacheName of cacheNames) {
      const cache = await caches.open(cacheName);
      const requests = await cache.keys();
      for (const request of requests) {
        let fileName = "";
        try {
          fileName = decodeURIComponent(new URL(request.url).pathname.split("/").pop());
        } catch (_) {}
        if (PURGE_NAMES.has(fileName) && await cache.delete(request)) removed++;
      }
    }
    return removed;
  }

  async function loadScript(src) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(src, document.baseURI).href;
      script.onload = resolve;
      script.onerror = () => reject(new Error("بارگذاری فایل موتور ناموفق بود: " + src));
      document.head.appendChild(script);
    });
  }

  async function loadPiper() {
    if (piperReadyPromise) return piperReadyPromise;
    piperReadyPromise = (async () => {
      if (typeof window.piperPhonemize !== "function") {
        await loadScript("./tts/piper-phonemize/piper-phonemize.js");
      }
      await new Promise((resolve, reject) => {
        window.Module = {
          locateFile(path) {
            const fileName = String(path).split("/").pop();
            if (fileName.endsWith(".wasm") || fileName.endsWith(".data")) {
              return new URL("./tts-cache/" + fileName, document.baseURI).href;
            }
            return new URL("./tts/piper-phonemize/" + path, document.baseURI).href;
          },
          onRuntimeInitialized() {
            try {
              const sampleRate = window.piperPhonemizeInitialize();
              if (sampleRate > 0) resolve();
              else reject(new Error("موتور تبدیل متن فارسی به آوا آماده نشد."));
            } catch (error) {
              reject(error);
            }
          },
          onAbort(reason) {
            reject(new Error("بارگذاری موتور تلفظ متوقف شد: " + reason));
          }
        };
        loadScript("./tts/piper-phonemize/piper-phonemize-wasm-main.js").catch(reject);
      });
    })();
    return piperReadyPromise;
  }

  async function loadWorker() {
    if (workerReadyPromise) return workerReadyPromise;
    workerReadyPromise = new Promise((resolve, reject) => {
      worker = new Worker(new URL("./tts/voice-worker.js", document.baseURI));
      worker.onerror = event => reject(new Error("خطای اجرای موتور گفتار: " + (event.message || "نامشخص")));
      worker.onmessage = event => {
        const data = event.data || {};
        if (data.type === "loading") {
          setStatus(data.status || "در حال آماده‌سازی موتور گفتار...");
        } else if (data.type === "ready") {
          engineReady = true;
          setStatus("صدای فارسی Amir آماده است. می‌توانید میکروفون را فعال کنید.");
          window.dispatchEvent(new Event("persian-tts-ready"));
          resolve();
        } else if (data.type === "audio" && pendingSpeech) {
          const pending = pendingSpeech;
          pendingSpeech = null;
          playAudio(data.samples, data.sampleRate).then(pending.resolve, pending.reject);
        } else if (data.type === "error") {
          const error = new Error(data.message || "خطای موتور گفتار");
          if (!engineReady) reject(error);
          if (pendingSpeech) {
            pendingSpeech.reject(error);
            pendingSpeech = null;
          }
          setStatus(error.message);
        }
      };
    });
    return workerReadyPromise;
  }

  async function initialize() {
    await ensureServiceWorker();
    await loadPiper();
    await loadWorker();
    return true;
  }

  async function playAudio(samples, sampleRate) {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("مرورگر پخش صدای محلی را پشتیبانی نمی‌کند.");
      audioContext = new AudioContextClass();
    }
    if (audioContext.state === "suspended") await audioContext.resume();
    const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    return new Promise(resolve => {
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContext.destination);
      source.onended = resolve;
      source.start();
    });
  }

  async function downloadAndInitialize() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) audioContext = new AudioContextClass();
    }
    if (audioContext && audioContext.state === "suspended") {
      try { await audioContext.resume(); } catch (_) {}
    }

    const cache = await getCache();
    const removed = await purgeExactSherpaAssets();
    if (removed) setStatus("فایل‌های صوتی قبلی پاک شدند؛ دریافت مدل فارسی Amir آغاز می‌شود...");
    setProgress(0);

    const storage = navigator.storage && navigator.storage.estimate
      ? await navigator.storage.estimate() : null;
    if (storage && Number.isFinite(storage.quota) &&
        storage.quota - (storage.usage || 0) < TOTAL_BYTES * 1.15) {
      throw new Error("فضای خالی گوشی کافی نیست؛ حدود ۶۰ مگابایت فضای آزاد لازم است.");
    }
    if (navigator.storage && navigator.storage.persist) {
      try { await navigator.storage.persist(); } catch (_) {}
    }

    let completed = 0;
    for (let index = 0; index < ASSETS.length; index++) {
      const asset = ASSETS[index];
      const key = cacheKey(asset.name);
      setStatus("دریافت فایل " + (index + 1) + " از " + ASSETS.length + ": " + asset.name);
      const response = await fetch(asset.base + asset.name, { cache: "no-store" });
      if (!response.ok || response.type === "opaque" || !response.body) {
        throw new Error("دریافت فایل ناموفق بود: " + asset.name + "؛ وضعیت HTTP: " + response.status);
      }

      const cacheWrite = cache.put(key, response.clone());
      const reader = response.body.getReader();
      let received = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        received += part.value.byteLength;
        setProgress((completed + Math.min(received, asset.size)) / TOTAL_BYTES * 100);
      }
      await cacheWrite;
      if (received !== asset.size) {
        await cache.delete(key);
        throw new Error("اندازهٔ فایل دریافتی با نسخهٔ معتبر برابر نیست: " + asset.name +
          "؛ دریافت‌شده " + received + " از " + asset.size + " بایت.");
      }
      completed += asset.size;
      setProgress(completed / TOTAL_BYTES * 100);
    }

    setStatus("فایل‌ها ذخیره شدند؛ موتور گفتار فارسی Amir در حال راه‌اندازی است...");
    await initialize();
    setProgress(100);
    return true;
  }

  async function restore() {
    try {
      if (!(await hasAllAssets())) {
        setStatus("برای فعال‌شدن صدای فارسی Amir، ابتدا مدل را با رضایت خود دانلود کنید.");
        return false;
      }
      setStatus("مدل فارسی Amir روی این دستگاه موجود است؛ در حال آماده‌سازی...");
      await initialize();
      setProgress(100);
      return true;
    } catch (error) {
      setStatus(error.message);
      return false;
    }
  }

  async function speak(text) {
    if (!engineReady || !worker) throw new Error("ابتدا مدل فارسی Amir را دانلود و آماده کنید.");
    const sentences = window.piperPhonemize(text, "fa");
    if (!sentences) throw new Error("تبدیل متن فارسی به آوا ناموفق بود.");
    const phonemeCodepoints = sentences.filter(sentence => sentence && sentence.length > 0);
    if (!phonemeCodepoints.length) throw new Error("متن برای تولید صدا قابل پردازش نیست.");
    return new Promise((resolve, reject) => {
      if (pendingSpeech) {
        pendingSpeech.reject(new Error("درخواست گفتار قبلی لغو شد."));
        pendingSpeech = null;
      }
      pendingSpeech = { resolve, reject };
      worker.postMessage({ type: "speak", phonemeCodepoints, speed: 0.92 });
    });
  }

  window.PersianTTS = {
    downloadAndInitialize,
    restore,
    speak,
    isReady: () => engineReady,
    totalBytes: TOTAL_BYTES
  };
})();