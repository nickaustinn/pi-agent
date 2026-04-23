# pi-agent

A personal AI sidekick with a fun, slightly-snarky personality. Powered by
`llama-3.3-70b-versatile` via the [Groq](https://groq.com) API — fast and free.

## Setup

```sh
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# then edit .env and paste your Groq API key (get one at console.groq.com)
```

## Run

```sh
python main.py
```

Type to chat. `exit`, `quit`, or ctrl-d to leave.

## Tweaking the personality

Edit `SYSTEM_PROMPT` in `main.py`. That's the whole vibe.
