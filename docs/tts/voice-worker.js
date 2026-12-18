const TTS_BINARY_FILES = new Set([
  "sherpa-onnx-wasm-main-tts.wasm"
]);

let tts = null;

async function installCachedFile(name) {
  const url = new URL("../tts-cache/" + name, self.location.href);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Cached Persian model file is missing: " + name + " (HTTP " + response.status + ")");
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  self.Module.FS_createDataFile("/", name, bytes, true, true, true);
}

self.Module = {
  locateFile(path, scriptDirectory = "") {
    const fileName = String(path).split("/").pop();
    if (TTS_BINARY_FILES.has(fileName)) {
      return new URL("../tts-cache/" + fileName, self.location.href).href;
    }
    return scriptDirectory + path;
  },
  // The old generated Sherpa package contained Mana and unrelated demo models.
  // The patched glue has an empty data-file manifest; return an empty package
  // so it never requests or installs that obsolete 127 MB bundle.
  getPreloadedPackage() {
    return new ArrayBuffer(0);
  },
  setStatus(status) {
    self.postMessage({ type: "loading", status });
  },
  onRuntimeInitialized() {
    (async () => {
      self.postMessage({ type: "loading", status: "در حال بارگذاری مدل فارسی Amir..." });
      await installCachedFile("model.onnx");
      await installCachedFile("tokens.txt");
      const config = {
        offlineTtsModelConfig: {
          offlineTtsVitsModelConfig: {
            model: "/model.onnx",
            tokens: "/tokens.txt"
          },
          numThreads: 1,
          debug: 0,
          provider: "cpu"
        },
        maxNumSentences: 1
      };
      tts = createOfflineTts(self.Module, config);
      self.postMessage({
        type: "ready",
        sampleRate: tts.sampleRate,
        numSpeakers: tts.numSpeakers
      });
    })().catch(error => {
      self.postMessage({ type: "error", message: "راه‌اندازی صدای فارسی Amir ناموفق بود: " + error.message });
    });
  }
};

importScripts("./sherpa-onnx-wasm-main-tts.js");
importScripts("./sherpa-onnx-tts.js");

self.onmessage = event => {
  const message = event.data || {};
  if (message.type !== "speak") return;
  if (!tts) {
    self.postMessage({ type: "error", message: "موتور صدای فارسی هنوز آماده نیست." });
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
    self.postMessage({ type: "error", message: "تولید گفتار ناموفق بود: " + error.message });
  }
};