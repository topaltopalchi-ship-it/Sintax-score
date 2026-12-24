(() => {
  "use strict";

  const BASE = new URL("./tts-model/", document.baseURI).href;
  const CACHE_NAME = "cardio-voice-tts-parisa-v1";
  const ASSETS = [
    { name: "g2p_encoder.onnx", size: 3459754 },
    { name: "g2p_decoder.onnx", size: 5305604 },
    { name: "tiny-ava-parisa.onnx", size: 21361734 }
  ];
  const TOTAL_BYTES = ASSETS.reduce((n, a) => n + a.size, 0);
  const RUNTIME = [
    "ort.wasm.min.js",
    "ort-wasm-simd-threaded.mjs",
    "ort-wasm-simd-threaded.wasm",
    "ort-wasm-simd.wasm",
    "ort-wasm-threaded.wasm",
    "ort-wasm.wasm"
  ];
  let engineReady = false, worker = null, workerReady = null;
  let audioContext = null, pending = null, speechId = 0, playbackQueue = Promise.resolve(), activeSource = null;

  function setStatus(message) {
    const node = document.getElementById("ttsStatus");
    if (node) node.textContent = message;
  }
  function setProgress(value) {
    const bar = document.getElementById("ttsProgress");
    if (bar) bar.value = Math.max(0, Math.min(100, value));
  }
  async function ensureServiceWorker() {
    if (!("caches" in window))
      throw new Error("مرورگر از ذخیره‌سازی محلی فایل‌ها پشتیبانی نمی‌کند.");
    if (!("serviceWorker" in navigator)) {
      setStatus("ذخیره‌سازی آفلاین در دسترس نیست؛ دانلود مستقیم ادامه می‌یابد.");
      return false;
    }
    const timeout = (promise, label) => Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(label)), 10000))
    ]);
    try {
      await timeout(
        navigator.serviceWorker.register("./sw.js?v=55", { updateViaCache: "none" }),
        "ثبت سرویس‌ورکر زمان‌بر شد."
      );
      await timeout(navigator.serviceWorker.ready, "آماده‌سازی سرویس‌ورکر زمان‌بر شد.");
      // CacheStorage and fetch work without a controlling service worker.
      // Never wait indefinitely for controllerchange on mobile browsers.
      return Boolean(navigator.serviceWorker.controller);
    } catch (error) {
      setStatus("سرویس‌ورکر آماده نشد؛ دانلود مستقیم فایل‌ها ادامه می‌یابد.");
      return false;
    }
  }
  async function cacheAsset(cache, asset, index) {
    const url = new URL(asset.name, BASE).href;
    const key = new Request(url);
    const cached = await cache.match(key);
    if (cached) {
      setProgress((ASSETS.slice(0, index).reduce((n, a) => n + a.size, 0) + asset.size) / TOTAL_BYTES * 100);
      return;
    }
    setStatus("دریافت فایل " + (index + 1) + " از " + ASSETS.length + ": " + asset.name);
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("دریافت فایل ناموفق بود: " + asset.name);
    let bytes;
    if (response.body && typeof response.body.getReader === "function") {
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        chunks.push(part.value);
        received += part.value.byteLength;
        const before = ASSETS.slice(0, index).reduce((n, a) => n + a.size, 0);
        setProgress((before + Math.min(received, asset.size)) / TOTAL_BYTES * 100);
      }
      if (received !== asset.size) throw new Error("اندازه فایل معتبر نیست: " + asset.name);
      bytes = new Uint8Array(received);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    } else {
      bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.byteLength !== asset.size) throw new Error("اندازه فایل معتبر نیست: " + asset.name);
    }
    await cache.put(key, new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } }));
    setProgress((ASSETS.slice(0, index + 1).reduce((n, a) => n + a.size, 0)) / TOTAL_BYTES * 100);
  }
  async function cacheRuntime() {
    const appCache = await caches.open("cardio-voice-app-v122");
    for (const name of RUNTIME) {
      const url = new URL("./tts/onnxruntime/" + name, document.baseURI).href;
      if (await appCache.match(url)) continue;
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        if (name.endsWith(".wasm") && response.status === 404) continue;
        throw new Error("بارگذاری موتور ONNX ناموفق بود: " + name);
      }
      await appCache.put(url, response.clone());
    }
  }
  function playAudio(samples, sampleRate) {
    if (!audioContext) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return Promise.reject(new Error("مرورگر پخش صدای محلی را پشتیبانی نمی‌کند."));
      audioContext = new Ctx();
    }
    return (async () => {
      if (audioContext.state === "suspended") await audioContext.resume();
      const buffer = audioContext.createBuffer(1, samples.length, sampleRate);
      buffer.getChannelData(0).set(samples);
      await new Promise(resolve => {
        const source = audioContext.createBufferSource();
        activeSource = source;
        source.buffer = buffer;
        source.connect(audioContext.destination);
        source.onended = () => { if(activeSource===source) activeSource=null; resolve(); };
        source.start();
      });
    })();
  }
  function createWorker() {
    if (worker) return workerReady;
    worker = new Worker("./tts/parisa-worker.js");
    workerReady = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        if (!engineReady) {
          if (worker) worker.terminate();
          worker = null;
          workerReady = null;
          reject(new Error("راه‌اندازی صدای پریسا بیش از حد طول کشید."));
        }
      }, 90000);
      worker.onmessage = event => {
        const msg = event.data || {};
        if (msg.type === "status") {
          setStatus(msg.text || "در حال آماده‌سازی صدای پریسا...");
          if (typeof msg.progress === "number") setProgress(Math.max(0, msg.progress * 100));
        } else if (msg.type === "ready") {
          clearTimeout(timeout);
          engineReady = true;
          setStatus("صدای فارسی پریسا آماده است.");
          window.dispatchEvent(new Event("persian-tts-ready"));
          resolve(true);
        } else if (msg.type === "sentence" && pending && msg.id === pending.id) {
          const samples = new Float32Array(msg.audio);
          playbackQueue = playbackQueue.then(() => playAudio(samples, msg.sampleRate));
          playbackQueue.catch(error => {
            if (pending) { pending.reject(error); pending = null; }
          });
        } else if (msg.type === "done" && pending && msg.id === pending.id) {
          const current = pending;
          playbackQueue.then(() => {
            if (pending === current) { pending = null; current.resolve(true); }
          }).catch(error => {
            if (pending === current) { pending = null; current.reject(error); }
          });
        } else if (msg.type === "error") {
          const error = new Error(msg.message || "خطای موتور گفتار پریسا");
          if (!engineReady) {
            clearTimeout(timeout);
            if (worker) worker.terminate();
            worker = null;
            workerReady = null;
            reject(error);
          }
          if (pending && (msg.id === undefined || msg.id === pending.id)) {
            pending.reject(error); pending = null;
          }
          setStatus(error.message);
        }
      };
      worker.onerror = event => {
        clearTimeout(timeout);
        const error = new Error(event.message || "خطای اجرای Worker پریسا");
        if (!engineReady) {
          if (worker) worker.terminate();
          worker = null;
          workerReady = null;
          reject(error);
        }
        if (pending) { pending.reject(error); pending = null; }
      };
    });
    worker.postMessage({ type: "load" });
    return workerReady;
  }
  async function downloadAndInitialize() {
    await ensureServiceWorker();
    if (navigator.storage && navigator.storage.persist) {
      try { await navigator.storage.persist(); } catch (_) {}
    }
    let estimate = null;
    if (navigator.storage && navigator.storage.estimate) {
      try { estimate = await navigator.storage.estimate(); } catch (_) {}
    }
    const quota = estimate && Number(estimate.quota);
    const usage = estimate && Number(estimate.usage || 0);
    if (Number.isFinite(quota) && Number.isFinite(usage) &&
        quota - usage < (TOTAL_BYTES + 34 * 1024 * 1024) * 1.2)
      throw new Error("فضای ذخیره‌سازی گوشی کافی نیست؛ لطفاً حداقل ۷۵ مگابایت فضای آزاد کنید.");
    const cache = await caches.open(CACHE_NAME);
    setProgress(0);
    for (let i = 0; i < ASSETS.length; i++) await cacheAsset(cache, ASSETS[i], i);
    setStatus("مدل پریسا دریافت شد؛ آماده‌سازی موتور ONNX...");
    await cacheRuntime();
    await createWorker();
    setProgress(100);
    return true;
  }
  async function restore() {
    try {
      await ensureServiceWorker();
      const cache = await caches.open(CACHE_NAME);
      for (const asset of ASSETS) {
        if (!(await cache.match(new URL(asset.name, BASE).href))) {
          setStatus("برای فعال‌شدن صدای پریسا، ابتدا مدل را دانلود کنید.");
          return false;
        }
      }
      setStatus("مدل پریسا روی دستگاه موجود است؛ در حال آماده‌سازی...");
      await cacheRuntime();
      await createWorker();
      return true;
    } catch (error) {
      setStatus("صدای پریسا هنوز آماده نیست: " + error.message);
      return false;
    }
  }
  async function speak(text) {
    if (!engineReady || !worker) throw new Error("ابتدا مدل فارسی پریسا را دانلود و آماده کنید.");
    if(activeSource){ try{activeSource.stop();}catch(_){} activeSource=null; }
    if (pending) {
      worker.postMessage({ type: "cancel", id: pending.id });
      pending.reject(new Error("گفتار قبلی متوقف شد."));
      pending = null;
    }
    playbackQueue = Promise.resolve();
    const id = ++speechId;
    return new Promise((resolve, reject) => {
      pending = { id, resolve, reject };
      worker.postMessage({ type: "speak", id, text, speed: 1.0, pitchShift: 0.0, pitchRange: 1.05 });
    });
  }
  window.PersianTTS = {
    downloadAndInitialize, restore, speak,
    isReady: () => engineReady,
    totalBytes: TOTAL_BYTES
  };
})();