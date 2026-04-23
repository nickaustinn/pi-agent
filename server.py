"""pi-agent web server: speech in, speech out, with a fun personality."""

from __future__ import annotations

import base64
import io
import os
import wave
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from groq import Groq
from piper import PiperVoice
from pydantic import BaseModel

from main import MODEL, SYSTEM_PROMPT, load_dotenv

ROOT = Path(__file__).parent
VOICES_DIR = ROOT / "voices"
STATIC_DIR = ROOT / "static"

load_dotenv()
api_key = os.environ.get("GROQ_API_KEY")
if not api_key:
    raise SystemExit("GROQ_API_KEY not set. put it in .env or export it.")

groq_client = Groq(api_key=api_key)
voice_cache: dict[str, PiperVoice] = {}


def list_voices() -> list[str]:
    return sorted(p.stem for p in VOICES_DIR.glob("*.onnx"))


def get_voice(name: str) -> PiperVoice:
    if name not in voice_cache:
        model_path = VOICES_DIR / f"{name}.onnx"
        if not model_path.exists():
            raise HTTPException(404, f"voice '{name}' not found")
        voice_cache[name] = PiperVoice.load(str(model_path))
    return voice_cache[name]


def synthesize_wav_bytes(voice: PiperVoice, text: str) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        voice.synthesize_wav(text, wf)
    return buf.getvalue()


app = FastAPI(title="pi-agent")


class ChatTurn(BaseModel):
    role: str
    content: str


@app.get("/api/voices")
def voices_endpoint() -> dict:
    return {"voices": list_voices()}


@app.post("/api/chat")
async def chat_endpoint(
    audio: UploadFile = File(...),
    voice: str = Form(...),
    history: str = Form("[]"),
) -> dict:
    import json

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

    wav_bytes = synthesize_wav_bytes(get_voice(voice), reply)

    return {
        "transcript": transcript,
        "reply": reply,
        "audio_base64": base64.b64encode(wav_bytes).decode("ascii"),
    }


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
