const TTS_BINARY_FILES = new Set([
  "sherpa-onnx-wasm-main-tts.data",
  "sherpa-onnx-wasm-main-tts.wasm"
]);

let tts = null;

async function startTtsRuntime() {
  const wasmUrl = new URL("../tts-source/sherpa-onnx-wasm-main-tts.wasm", self.location.href);
  self.postMessage({ type: "loading", status: "در حال بررسی فایل اجرایی موتور صدای فارسی..." });
  const response = await fetch(wasmUrl.href, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("فایل اجرایی موتور صدای فارسی پیدا نشد. HTTP " + response.status + " — " + wasmUrl.href);
  }
  const wasmBinary = await response.arrayBuffer();

  self.Module = {
    wasmBinary,
    locateFile(path, scriptDirectory = "") {
      if (TTS_BINARY_FILES.has(path)) {
        return new URL("../tts-source/" + path, self.location.href).href;
      }
      return scriptDirectory + path;
    },
    setStatus(status) {
      self.postMessage({ type: "loading", status });
    },
    onRuntimeInitialized() {
      try {
        tts = createOfflineTts(self.Module);
        self.postMessage({
          type: "ready",
          sampleRate: tts.sampleRate,
          numSpeakers: tts.numSpeakers
        });
      } catch (error) {
        self.postMessage({ type: "error", message: "TTS initialization failed: " + error.message });
      }
    },
    onAbort(reason) {
      self.postMessage({ type: "error", message: "Sherpa WASM aborted: " + reason });
    }
  };

  importScripts("./sherpa-onnx-wasm-main-tts.js");
  importScripts("./sherpa-onnx-tts.js");
}

startTtsRuntime().catch(error => {
  self.postMessage({ type: "error", message: error.message || String(error) });
});

self.onmessage = event => {
  const message = event.data || {};
  if (message.type !== "speak") return;
  if (!tts) {
    self.postMessage({ type: "error", message: "Persian voice engine is not ready." });
    return;
  }
  try {
    const config = {
      phonemeCodepoints: message.phonemeCodepoints,
      sid: 0,
      speed: message.speed || 0.92,
      callback: () => 1
    };
    const audio = tts.generateWithConfig(message.text || "", config);
    const samples = audio.samples;
    self.postMessage({
      type: "audio",
      samples,
      sampleRate: audio.sampleRate || tts.sampleRate
    }, [samples.buffer]);
  } catch (error) {
    self.postMessage({ type: "error", message: "Speech generation failed: " + error.message });
  }
};
