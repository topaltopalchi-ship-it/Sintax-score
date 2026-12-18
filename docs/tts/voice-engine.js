(() => {
  "use strict";

  // Standalone Parisa v1 + matching Persian G2P. The old Mana cache is deliberately untouched.
  const CACHE_NAME = "cardio-voice-parisa-v1";
  const MODEL_URLS = [
    "https://raw.githubusercontent.com/mallah yari/tiny-ava/9a66ac6b8f6fbb36ea751f7c7858079bdecf9d72/demo/assets/g2p/g2p_encoder.onnx".replace("mallah yari","mallahyari"),
    "https://raw.githubusercontent.com/mallah yari/tiny-ava/9a66ac6b8f6fbb36ea751f7c7858079bdecf9d72/demo/assets/g2p/g2p_decoder.onnx".replace("mallah yari","mallahyari"),
    "https://raw.githubusercontent.com/mallah yari/tiny-ava/9a66ac6b8f6fbb36ea751f7c7858079bdecf9d72/demo/assets/tiny-ava-parisa.onnx".replace("mallah yari","mallahyari")
  ];

  let worker = null;
  let readyPromise = null;
  let resolveReady = null;
  let rejectReady = null;
  let pendingSpeech = null;
  let audioContext = null;
  let engineReady = false;

  function setStatus(message) {
    const node = document.getElementById("ttsStatus");
    if (node) node.textContent = message;
  }

  function setProgress(value) {
    const bar = document.getElementById("ttsProgress");
    if (bar) bar.value = Math.max(0, Math.min(100, value));
  }

  function ensureWorker() {
    if (worker) return;
    readyPromise = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    worker = new Worker(new URL("./tts/voice-worker.js", document.baseURI));
    worker.onmessage = event => {
      const data = event.data || {};
      if (data.type === "status") {
        if (data.text) setStatus(data.text);
        if (Number.isFinite(data.progress)) setProgress(data.progress * 100);
      } else if (data.type === "ready") {
        engineReady = true;
        setProgress(100);
        setStatus("صدای فارسی پریسا آماده است.");
        if (resolveReady) { resolveReady(true); resolveReady = null; rejectReady = null; }
        window.dispatchEvent(new Event("persian-tts-ready"));
      } else if (data.type === "done" && pendingSpeech) {
        const pending = pendingSpeech;
        pendingSpeech = null;
        playAudio(data.audio, data.sampleRate).then(pending.resolve, pending.reject);
      } else if (data.type === "error") {
        const error = new Error(data.message || "خطای موتور گفتار فارسی");
        if (!engineReady && rejectReady) { rejectReady(error); resolveReady = null; rejectReady = null; }
        if (pendingSpeech) { pendingSpeech.reject(error); pendingSpeech = null; }
        setStatus(error.message);
      }
    };
    worker.onerror = event => {
      const error = new Error("خطای اجرای موتور گفتار: " + (event.message || "نامشخص"));
      if (!engineReady && rejectReady) { rejectReady(error); resolveReady = null; rejectReady = null; }
      if (pendingSpeech) { pendingSpeech.reject(error); pendingSpeech = null; }
      setStatus(error.message);
    };
  }

  async function playAudio(samples, sampleRate) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === "suspended") await audioContext.resume();
    const buffer = audioContext.createBuffer(1, samples.length, sampleRate || 24000);
    buffer.getChannelData(0).set(samples);
    return new Promise(resolve => {
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContext.destination);
      source.onended = resolve;
      source.start();
    });
  }

  async function hasAllAssets() {
    const cache = await caches.open(CACHE_NAME);
    for (const url of MODEL_URLS) if (!(await cache.match(url))) return false;
    return true;
  }

  async function downloadAndInitialize() {
    if (!("caches" in window) || !("Worker" in window)) {
      throw new Error("این مرورگر ذخیره‌سازی آفلاین یا Web Worker را پشتیبانی نمی‌کند.");
    }
    if (navigator.storage && navigator.storage.persist) {
      try { await navigator.storage.persist(); } catch (_) {}
    }
    ensureWorker();
    setProgress(0);
    setStatus("در حال دریافت مدل مستقل پریسا و موتور تلفظ فارسی (حدود ۲۹ مگابایت)...");
    worker.postMessage({ type: "load" });
    await readyPromise;
    return true;
  }

  async function restore() {
    try {
      if (!(await hasAllAssets())) {
        setStatus("مدل پریسا هنوز دریافت نشده است؛ برای دریافت، دکمه را بزنید.");
        return false;
      }
      ensureWorker();
      setStatus("مدل پریسا روی گوشی موجود است؛ در حال آماده‌سازی...");
      worker.postMessage({ type: "load" });
      await readyPromise;
      return true;
    } catch (error) {
      setStatus(error.message);
      return false;
    }
  }

  async function speak(text) {
    if (!engineReady || !worker) throw new Error("ابتدا مدل مستقل پریسا را دریافت و آماده کنید.");
    if (!text || !text.trim()) throw new Error("متنی برای خواندن وجود ندارد.");
    return new Promise((resolve, reject) => {
      if (pendingSpeech) {
        pendingSpeech.reject(new Error("درخواست گفتار قبلی لغو شد."));
        pendingSpeech = null;
      }
      pendingSpeech = { resolve, reject };
      worker.postMessage({ type: "speak", text, speed: 0.96, pitchShift: 0, pitchRange: 1.05 });
    });
  }

  window.PersianTTS = {
    downloadAndInitialize,
    restore,
    speak,
    isReady: () => engineReady,
    totalBytes: 30177092
  };
})();