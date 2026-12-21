#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MODEL_DIR="docs/tts-model"
ORT_DIR="docs/tts/onnxruntime"
mkdir -p "$MODEL_DIR" "$ORT_DIR"
rm -rf "$MODEL_DIR" "$ORT_DIR"
mkdir -p "$MODEL_DIR" "$ORT_DIR"

BASE="https://raw.githubusercontent.com/mallahyari/tiny-ava/eb4dd87438aef3235c6efaed1faba714f0d75ae5/demo/assets"
curl -fL --retry 4 --retry-delay 3 "$BASE/g2p/g2p_encoder.onnx" -o "$MODEL_DIR/g2p_encoder.onnx"
curl -fL --retry 4 --retry-delay 3 "$BASE/g2p/g2p_decoder.onnx" -o "$MODEL_DIR/g2p_decoder.onnx"
curl -fL --retry 4 --retry-delay 3 "$BASE/tiny-ava-parisa.onnx" -o "$MODEL_DIR/tiny-ava-parisa.onnx"
curl -fL --retry 4 --retry-delay 3 "https://raw.githubusercontent.com/mallahyari/tiny-ava/eb4dd87438aef3235c6efaed1faba714f0d75ae5/models/parisa/tiny-ava-parisa.json" -o "$MODEL_DIR/tiny-ava-parisa.json"

test "$(stat -c%s "$MODEL_DIR/g2p_encoder.onnx")" = "3459754"
test "$(stat -c%s "$MODEL_DIR/g2p_decoder.onnx")" = "5305604"
test "$(stat -c%s "$MODEL_DIR/tiny-ava-parisa.onnx")" = "21361734"
test "$(stat -c%s "$MODEL_DIR/tiny-ava-parisa.json")" = "761"
test "$(git hash-object "$MODEL_DIR/g2p_encoder.onnx")" = "74359b2e0b485e6d6aa2d1d65c3043eb4b06f5f0"
test "$(git hash-object "$MODEL_DIR/g2p_decoder.onnx")" = "40bdf1fad1ce2dad15bd39c624de360cac0d5aaa"
test "$(git hash-object "$MODEL_DIR/tiny-ava-parisa.onnx")" = "92f29f7b1beb03b52ee149d6e9124375491f94d4"
test "$(git hash-object "$MODEL_DIR/tiny-ava-parisa.json")" = "eafc082b6772cf83662afefa5866e0acf24021c0"

TMP_ORT="$(mktemp -d)"
trap 'rm -rf "$TMP_ORT"' EXIT
(
  cd "$TMP_ORT"
  npm pack onnxruntime-web@1.20.1
  tar -xzf onnxruntime-web-1.20.1.tgz
  cp package/dist/ort.wasm.min.js "$ROOT/$ORT_DIR/"
  cp package/dist/ort-wasm-simd-threaded.mjs "$ROOT/$ORT_DIR/"
  for wasm in package/dist/ort*.wasm; do cp "$wasm" "$ROOT/$ORT_DIR/"; done
)

test -s "$ORT_DIR/ort.wasm.min.js"
test -s "$ORT_DIR/ort-wasm-simd-threaded.mjs"
test -s "$ORT_DIR/ort-wasm-simd-threaded.wasm"
echo "Parisa models and ONNX Runtime staged and verified."
du -sh "$MODEL_DIR" "$ORT_DIR"
