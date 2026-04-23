# pi-agent

A personal AI sidekick with a fun, slightly-snarky personality.

- **Brain:** `llama-3.3-70b-versatile` via [Groq](https://groq.com) (free API)
- **Ears:** Groq Whisper (`whisper-large-v3-turbo`)
- **Voice:** [Piper TTS](https://github.com/rhasspy/piper) — local, free, lots of voices
- **Face:** tiny FastAPI server + vanilla JS frontend

Designed to eventually run headless on a Raspberry Pi with a USB mic + speaker.
Everything that talks to the network goes through one API key (Groq). TTS stays
local.

## Setup

```sh
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# paste your Groq API key (get one free at console.groq.com)

./download_voices.sh   # grabs 4 starter voices (~300 MB total)
```

## Run (web)

```sh
python server.py
```

Open http://127.0.0.1:8000, pick a voice, hold the mic button, talk.

## Run (CLI, text only)

```sh
python main.py
```

## Adding more voices

Drop any `.onnx` + `.onnx.json` pair into `voices/`. They show up in the
dropdown automatically. Browse the full catalog at
https://huggingface.co/rhasspy/piper-voices.

## Tweaking the personality

Edit `SYSTEM_PROMPT` in `main.py`. Both the CLI and the web server use it.

## Roadmap

- [ ] Stream TTS chunks as the LLM generates (lower latency)
- [ ] Raspberry Pi build: wake word + always-on mic + local speaker
- [ ] Remember things between sessions
