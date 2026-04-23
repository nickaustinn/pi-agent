"""pi-agent web server: speech in, speech out, with a fun personality."""

from __future__ import annotations

import base64
import io
import json
import os
import urllib.error
import urllib.request
import wave
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from groq import Groq
from piper import PiperVoice

from main import MODEL, SYSTEM_PROMPT, load_dotenv

ROOT = Path(__file__).parent
VOICES_DIR = ROOT / "voices"
STATIC_DIR = ROOT / "static"

load_dotenv()
groq_key = os.environ.get("GROQ_API_KEY")
if not groq_key:
    raise SystemExit("GROQ_API_KEY not set. put it in .env or export it.")
elevenlabs_key = os.environ.get("ELEVENLABS_API_KEY")
tts_provider_pref = os.environ.get("TTS_PROVIDER", "elevenlabs").lower()
TTS_PROVIDER = "elevenlabs" if (tts_provider_pref == "elevenlabs" and elevenlabs_key) else "piper"
ELEVEN_MODEL = os.environ.get("ELEVENLABS_MODEL", "eleven_turbo_v2_5")

groq_client = Groq(api_key=groq_key)
piper_voice_cache: dict[str, PiperVoice] = {}

# id → display label + which voice each backend uses.
CHARACTERS: dict[str, dict] = {
    "claudia1": {
        "label": "Claudia-1",
        "piper_voice": "en_US-amy-medium",
        "elevenlabs_voice_id": "EXAVITQu4vr4xnSDxMaL",  # Sarah — warm US female
    },
    "claudia2": {
        "label": "Claudia-2",
        "piper_voice": "en_GB-alba-medium",
        "elevenlabs_voice_id": "Xb7hH8MSUJpSbSDYk0k2",  # Alice — British female
    },
    "claudy1": {
        "label": "Claudy-1",
        "piper_voice": "en_US-ryan-high",
        "elevenlabs_voice_id": "pNInz6obpgDQGcFmaJgB",  # Adam — deep US male
    },
    "claudy2": {
        "label": "Claudy-2",
        "piper_voice": "en_GB-alan-medium",
        "elevenlabs_voice_id": "onwK4e9ZLuTAKqWW03F9",  # Daniel — British male
    },
}


def get_piper_voice(name: str) -> PiperVoice:
    if name not in piper_voice_cache:
        model_path = VOICES_DIR / f"{name}.onnx"
        if not model_path.exists():
            raise HTTPException(
                500,
                f"piper voice '{name}' missing — run ./download_voices.sh",
            )
        piper_voice_cache[name] = PiperVoice.load(str(model_path))
    return piper_voice_cache[name]


def synthesize_piper(voice_name: str, text: str) -> bytes:
    voice = get_piper_voice(voice_name)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf)
    return buf.getvalue()


def synthesize_elevenlabs(voice_id: str, text: str) -> bytes:
    body = json.dumps(
        {
            "text": text,
            "model_id": ELEVEN_MODEL,
            "voice_settings": {
                "stability": 0.4,
                "similarity_boost": 0.75,
                "style": 0.3,
                "use_speaker_boost": True,
            },
        }
    ).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        data=body,
        headers={
            "xi-api-key": elevenlabs_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
    )
    try:
        return urllib.request.urlopen(req, timeout=30).read()
    except urllib.error.HTTPError as e:
        raise HTTPException(502, f"elevenlabs: HTTP {e.code} {e.read().decode()[:200]}")


def synthesize(character_id: str, text: str) -> tuple[bytes, str]:
    char = CHARACTERS.get(character_id)
    if not char:
        raise HTTPException(404, f"unknown character '{character_id}'")
    if TTS_PROVIDER == "elevenlabs":
        return synthesize_elevenlabs(char["elevenlabs_voice_id"], text), "audio/mpeg"
    return synthesize_piper(char["piper_voice"], text), "audio/wav"


app = FastAPI(title="pi-agent")


@app.get("/api/voices")
def voices_endpoint() -> dict:
    return {
        "provider": TTS_PROVIDER,
        "characters": [{"id": cid, "label": c["label"]} for cid, c in CHARACTERS.items()],
    }


@app.post("/api/chat")
async def chat_endpoint(
    audio: UploadFile = File(...),
    character: str = Form(...),
    history: str = Form("[]"),
) -> dict:
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(400, "empty audio")

    transcript = groq_client.audio.transcriptions.create(
        file=(audio.filename or "audio.webm", audio_bytes),
        model="whisper-large-v3-turbo",
    ).text.strip()

    if not transcript:
        raise HTTPException(400, "could not transcribe audio — try again")

    try:
        prior = json.loads(history)
    except json.JSONDecodeError:
        prior = []

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.extend(prior)
    messages.append({"role": "user", "content": transcript})

    completion = groq_client.chat.completions.create(
        model=MODEL,
        messages=messages,
        temperature=0.8,
    )
    reply = completion.choices[0].message.content.strip()

    audio_out, mime = synthesize(character, reply)

    return {
        "transcript": transcript,
        "reply": reply,
        "audio_base64": base64.b64encode(audio_out).decode("ascii"),
        "audio_mime": mime,
    }


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    print(f"pi-agent: TTS provider = {TTS_PROVIDER}")
    uvicorn.run(app, host="127.0.0.1", port=8000)
