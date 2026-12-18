# Cardio Voice — Vosk prototype

A separate experimental Persian speech-to-text service. It does not change the Cloudflare Worker or the PWA.

## Model
- Vosk: `vosk-model-small-fa-0.42` (downloaded by the service at startup; about 53 MB compressed).
- Model source: https://huggingface.co/localstack/vosk-models
- The model is not committed to this repository.

## Run locally
```bash
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

First startup downloads and loads the model. Check `GET /health`.

## Transcription input
`POST /transcribe` with multipart field `audio`. The current prototype accepts only WAV PCM, 16-bit, mono, 16 kHz, up to 15 MB. Browser WebM recordings are not accepted yet; a conversion stage is still required before connecting the PWA.

If `API_TOKEN` is configured, send `Authorization: Bearer <token>`.

## Render
Create a new Render Web Service from this repository and use `speech-server/render.yaml`, or configure:
- Root Directory: `speech-server`
- Build: `pip install -r requirements.txt`
- Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`

Set a strong `API_TOKEN` and restrict `ALLOWED_ORIGINS` to the deployed PWA origin before exposing the service. The included wildcard origin is only a temporary prototype default.

## Important limitations
- Free instances may sleep and take time to wake.
- Model download and memory use must be tested on the selected host; 53 MB is the compressed download size, not runtime RAM.
- Do not upload real patient audio or identifiable health information.
- This is not a validated clinical transcription or scoring system.
- Piper text-to-speech is not included yet.
