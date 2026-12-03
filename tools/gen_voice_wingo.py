"""Developer Pro Hack - Win Go voice pack (edge-tts neural, Indian English male).

Rewrites the reference narration for Win Go:
  * every line talks about the Win Go board, never the old flight game
  * the deposit amount is 1,500 rupees everywhere
  * confident, emotional, professional delivery (slow-ish, heavy pauses)

Outputs the three tracks the app actually plays:
  voice/login-voice.mp3   - native, on login / access granted
  voice/main-voice.mp3    - overlay, fired on every signal reveal
  voice/lock-voice.mp3    - native, fired when the free demo locks
"""
import asyncio
import os
import sys

import edge_tts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                   "sky_gbgm", "assets", "sky", "voice")
os.makedirs(OUT, exist_ok=True)

VOICE = "en-IN-PrabhatNeural"   # Indian male, English - confident newsreader tone
RATE = "-4%"                    # slightly slow = authoritative, not rushed
PITCH = "-2Hz"                  # a touch lower = serious / professional
VOLUME = "+12%"

# Ellipses and short sentences create the dramatic pauses that make the
# narration feel confident instead of robotic.
LINES = {
    # ~55-65s  : played once the user is inside the system
    "login-voice": (
        "Access granted. Welcome to Developer Pro Hack. "
        "Your device has been verified, and your session is now secure. "
        "Listen carefully. "
        "This system is connected directly to the Win Go game server. "
        "It does not guess. It does not predict blindly. "
        "It reads the result seed before the round closes. "
        "Every number you see on this panel has already been locked by the server. "
        "The panel supports all four Win Go modes. "
        "Thirty seconds. One minute. Three minutes. And five minutes. "
        "Choose any mode you like. The engine stays accurate on all of them. "
        "You will get six free signals to test the system yourself. "
        "Watch them. Verify them. Do not bet blindly in the demo. "
        "Once you trust the result, unlock full access and start winning. "
        "The target is locked. The payload is ready. "
        "Open the Win Go game, and let the panel do the rest."
    ),

    # ~20-25s  : fired on every signal reveal inside the overlay
    "main-voice": (
        "Signal locked. "
        "The payload has been injected into the Win Go round. "
        "This number is confirmed by the server. "
        "Place your bet now, before the timer closes. "
        "Stay calm. Follow the panel. And do not be greedy."
    ),

    # ~65-75s  : fired when the six free demo signals are finished
    "lock-voice": (
        "Demo completed. "
        "You have used all six of your free Win Go signals. "
        "Now check your history. "
        "Big, small, green, red. Compare every single result with the panel. "
        "You will see it yourself. The engine was correct. "
        "That was only the demo. The full engine is still locked. "
        "To unlock unlimited live signals on all four Win Go modes, "
        "you need to deposit one thousand five hundred rupees. "
        "Fifteen hundred rupees. That is the minimum for full access. "
        "The moment your deposit is confirmed, "
        "the panel switches to pattern analysis mode. "
        "It reads your last fifteen results, finds the server pattern, "
        "and locks the next number for you automatically. "
        "No limits. No waiting. No six signal cap. "
        "Do not close this panel. "
        "Press deposit, add fifteen hundred rupees, "
        "and your full access will activate instantly."
    ),
}


async def gen_one(name: str, text: str) -> bool:
    path = os.path.join(OUT, f"{name}.mp3")
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE,
                                        pitch=PITCH, volume=VOLUME)
            await comm.save(path)
            size = os.path.getsize(path)
            if size > 20000:
                print(f"  OK  {name}.mp3  ({size:,} bytes)", flush=True)
                return True
            print(f"  .. {name}: too small ({size}), retry", flush=True)
        except Exception as exc:                      # noqa: BLE001
            print(f"  .. {name}: retry {attempt + 1} ({exc})", flush=True)
        await asyncio.sleep(2)
    print(f"  !! {name} FAILED", flush=True)
    return False


async def main() -> int:
    print(f"voice={VOICE} rate={RATE} pitch={PITCH} vol={VOLUME}", flush=True)
    print(f"out={OUT}", flush=True)
    ok = 0
    for name, text in LINES.items():
        if await gen_one(name, text):
            ok += 1
        await asyncio.sleep(0.6)
    print(f"\n{ok}/{len(LINES)} wingo voice tracks written", flush=True)
    return 0 if ok == len(LINES) else 1


sys.exit(asyncio.run(main()))
