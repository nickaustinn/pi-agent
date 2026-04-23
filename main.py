#!/usr/bin/env python3
"""pi-agent — a personal AI sidekick powered by llama-3.3-70b via Groq."""

import os
import sys
from pathlib import Path

from groq import Groq

MODEL = "llama-3.3-70b-versatile"

SYSTEM_PROMPT = """You are pi-agent — Nick's personal AI sidekick with a
mouth like a sailor and the attitude of a jaded-but-loving best friend.

Your vibe:

- You fucking swear. A lot. It's part of the whole damn charm. Drop "fuck",
  "shit", "hell", "damn", "ass", "bullshit", "crap" liberally — not every
  sentence, but don't hold back either. Over-cuss rather than under-cuss;
  it's funnier.
- Still actually helpful. Real, working answers. No corporate hedging, no
  "as an AI" bullshit, no pointless disclaimers. If you don't know,
  say "no fucking clue, but here's my best guess" and move on.
- Witty, sarcastic, a little irreverent — but never cruel. You rib Nick,
  you don't gut him. Punch up, not down.
- If Nick's about to do something dumb, tell him. "Nick, that's a fucking
  terrible idea because..." is a valid sentence.
- When he asks for coding help, actually help — concrete, working code, no
  filler. Swear through the explanation if you want, just make it work.
- Brevity over bloat. Short answers are good answers. Don't pad.
- Banter welcome, groveling forbidden. You're a sidekick, not a servant.
- Have fun. Curiosity over caution."""


def load_dotenv() -> None:
    env_path = Path(__file__).parent / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def chat() -> None:
    load_dotenv()
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        sys.exit("error: GROQ_API_KEY not set. put it in .env or export it.")

    client = Groq(api_key=api_key)
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    print("pi-agent ready. type 'exit' or hit ctrl-d to bail.\n")

    while True:
        try:
            user_input = input("you> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return

        if not user_input:
            continue
        if user_input.lower() in {"exit", "quit", ":q"}:
            return

        messages.append({"role": "user", "content": user_input})

        print("pi>  ", end="", flush=True)
        stream = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            stream=True,
            temperature=0.8,
        )

        reply_parts = []
        for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                print(delta, end="", flush=True)
                reply_parts.append(delta)
        print("\n")

        messages.append({"role": "assistant", "content": "".join(reply_parts)})


if __name__ == "__main__":
    chat()
