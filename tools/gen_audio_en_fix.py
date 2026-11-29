"""Regenerate only the English male audio files that were left incomplete."""
import asyncio, edge_tts, os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
VOICE = "en-IN-PrabhatNeural"
RATE = "+4%"
PITCH = "+0Hz"

LINES = {
    "pattern":        "Pattern found. Next number is ready. Place your bet.",
    "server_connect": "Connecting to server. Live data syncing.",
    "analysis":       "Analysis in progress. Please wait.",
}

async def gen(name, text):
    path = os.path.join(OUT, name + ".mp3")
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
            await asyncio.wait_for(comm.save(path), timeout=25)
            if os.path.getsize(path) > 500:
                print(f"  {name}.mp3 OK ({os.path.getsize(path):,} bytes)", flush=True)
                return True
        except Exception as e:
            print(f"  {name}: retry {attempt+1} ({e})", flush=True)
        await asyncio.sleep(1)
    print(f"  {name} FAILED", flush=True)
    return False

async def main():
    for n, t in LINES.items():
        await gen(n, t)

asyncio.run(main())
