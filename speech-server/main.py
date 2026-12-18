import json
import os
import shutil
import urllib.request
import wave
import zipfile
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import NamedTemporaryFile

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from vosk import Model, KaldiRecognizer

MODEL_URL = "https://huggingface.co/localstack/vosk-models/resolve/main/vosk-model-small-fa-0.42.zip"
MODEL_DIR = Path(os.getenv("VOSK_MODEL_DIR", "/tmp/vosk-model-small-fa-0.42"))
MAX_AUDIO_BYTES = 15 * 1024 * 1024
API_TOKEN = os.getenv("API_TOKEN", "")
model = None


def load_model():
    global model
    if model is not None:
        return model
    if not (MODEL_DIR / "am" / "final.mdl").exists():
        MODEL_DIR.parent.mkdir(parents=True, exist_ok=True)
        archive = MODEL_DIR.parent / "vosk-fa.zip"
        request = urllib.request.Request(
            MODEL_URL,
            headers={"User-Agent": "CardioVoicePrototype/1.0"}
        )
        with urllib.request.urlopen(request, timeout=180) as response, open(archive, "wb") as target:
            shutil.copyfileobj(response, target)
        with zipfile.ZipFile(archive) as zf:
            root = MODEL_DIR.resolve()
            for item in zf.infolist():
                destination = (MODEL_DIR.parent / item.filename).resolve()
                if root not in destination.parents and destination != root:
                    raise RuntimeError("Unsafe path in model archive")
            zf.extractall(MODEL_DIR.parent)
        archive.unlink(missing_ok=True)
    model = Model(str(MODEL_DIR))
    return model


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load at startup; a free host may take time to wake and initialize.
    load_model()
    yield


app = FastAPI(title="Cardio Voice Vosk API", version="0.1.0", lifespan=lifespan)

origins = [x.strip() for x in os.getenv("ALLOWED_ORIGINS", "*").split(",") if x.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "cardio-voice-vosk",
        "model": "vosk-model-small-fa-0.42",
        "model_loaded": model is not None,
        "audio_format": "WAV PCM 16-bit, mono, 16000 Hz",
        "clinical_use": False,
    }


@app.post("/transcribe")
async def transcribe(
    audio: UploadFile = File(...),
    authorization: str | None = Header(default=None),
):
    if not API_TOKEN:
        raise HTTPException(status_code=503, detail="Server API_TOKEN is not configured")
    if authorization != f"Bearer {API_TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")
    raw = await audio.read(MAX_AUDIO_BYTES + 1)
    if len(raw) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file exceeds 15 MB")
    if not raw:
        raise HTTPException(status_code=400, detail="Empty audio file")

    temp_path = None
    try:
        with NamedTemporaryFile(suffix=".wav", delete=False) as temp:
            temp.write(raw)
            temp_path = temp.name
        with wave.open(temp_path, "rb") as wav:
            if wav.getnchannels() != 1 or wav.getsampwidth() != 2 or wav.getframerate() != 16000 or wav.getcomptype() != "NONE":
                raise HTTPException(
                    status_code=415,
                    detail="Please send WAV PCM 16-bit, mono, 16000 Hz audio."
                )
            recognizer = KaldiRecognizer(load_model(), wav.getframerate())
            recognizer.SetWords(True)
            while True:
                chunk = wav.readframes(4000)
                if not chunk:
                    break
                recognizer.AcceptWaveform(chunk)
            result = json.loads(recognizer.FinalResult())
            return {
                "ok": True,
                "text": result.get("text", ""),
                "words": result.get("result", []),
                "model": "vosk-model-small-fa-0.42",
                "warning": "Prototype transcription only. Review and correct all medical terms; not for clinical decisions.",
            }
    except wave.Error:
        raise HTTPException(status_code=400, detail="Invalid WAV audio")
    finally:
        if temp_path and os.path.exists(temp_path):
            os.unlink(temp_path)
