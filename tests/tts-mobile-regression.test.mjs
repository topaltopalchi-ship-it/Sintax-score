import fs from "node:fs";
import assert from "node:assert/strict";

const engine = fs.readFileSync("docs/tts/voice-engine.js", "utf8");
const html = fs.readFileSync("docs/index.html", "utf8");
const sw = fs.readFileSync("docs/sw.js", "utf8");

assert.match(engine, /Promise\.race\(/, "Service-worker registration and readiness must have bounded waits.");
assert.doesNotMatch(engine, /addEventListener\("controllerchange"/, "The downloader must never wait forever for controllerchange.");
assert.match(engine, /return Boolean\(navigator\.serviceWorker\.controller\)/, "A controlling service worker is optional for CacheStorage downloads.");
assert.match(engine, /cardio-voice-app-v122/, "The ONNX runtime cache must use the active app cache version.");
assert.match(sw, /cardio-voice-app-v122/, "The service worker cache version must match the runtime cache.");
assert.match(engine, /Number\.isFinite\(quota\).*Number\.isFinite\(usage\)/s, "Unknown storage estimates must not block downloads.");
assert.match(engine, /response\.arrayBuffer\(\)/, "Downloads must support browsers without a readable response stream.");
assert.match(html, /if\(currentLanguage==="en"\)\{[\s\S]*?return;\s*\}\s*message = correctPersianPrompt/,
  "English speech must return before any Persian TTS initialization.");
assert.match(html, /button\.textContent = "در حال آماده‌سازی دانلود\.\.\."/,
  "The download button must visibly respond immediately to a tap.");
assert.match(html, /window\.PersianTTS\.downloadAndInitialize\(\)/,
  "The visible download action must call the Persian model downloader.");

console.log("Mobile TTS and English-independence regression checks passed.");
