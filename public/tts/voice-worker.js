const TTS_BINARY_FILES = new Set([
  "sherpa-onnx-wasm-main-tts.data",
  "sherpa-onnx-wasm-main-tts.wasm"
]);

let tts = null;

self.Module = {
  locateFile(path, scriptDirectory = "") {
    // Sherpa's generated data loader may pass "../../bin/<filename>"
    // rather than the bare filename. Match by basename so both the .data
    // package and the .wasm binary resolve to the cached same-origin assets.
    const fileName = String(path).split("/").pop();
    if (TTS_BINARY_FILES.has(fileName)) {
      return new URL("../tts-cache/" + fileName, self.location.href).href;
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
  }
};

importScripts("./sherpa-onnx-wasm-main-tts.js");
importScripts("./sherpa-onnx-tts.js");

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
