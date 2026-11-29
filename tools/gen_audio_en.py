"""GBGM Predixo — ENGLISH MALE voice audio (edge-tts).

Indian male English voice (en-IN-PrabhatNeural) for India.
Confident, clear, one line per real tracking situation.
"""
import asyncio
import edge_tts
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE = "en-IN-PrabhatNeural"   # INDIAN MALE, English
RATE = "+4%"                    # brisk, confident
PITCH = "+0Hz"

# Short, punchy English lines. No Hindi / Hinglish.
LINES = {
    "splash":        "Welcome to GBGM Predixo. Loading the prediction engine. Get ready.",
    "home_new":      "Account ready. Open the Win Go game to start the hack.",
    "welcome_back":  "Welcome back. Predixo hack system is ready.",
    "unlock":        "Balance is low. Deposit now to unlock the hack.",
    "low_balance":   "Your balance is low. Deposit at least three hundred rupees.",
    "demo_start":    "Demo started. Watch the next five rounds for free. Every result will be correct.",
    "demo_win":      "See that? Winning is coming. This hack is fully accurate.",
    "demo_amazing":  "Amazing. Five correct predictions in a row. Deposit two thousand rupees for full access.",
    "deposit":       "Deposit two thousand rupees. Live predictions start right after that.",
    "hack_activate": "Deposit confirmed. Hack activated. Connecting to the server.",
    "live_predict":  "Live prediction ready. This number is hundred percent confirmed. Place your bet.",
    "win":           "Congratulations. Win confirmed. The next round is ready.",
    "m_analysis":    "Analysis running. Scanning previous patterns.",
    "m_predict":     "Prediction engine active. Calculating the next number.",
    "scanning":      "Game pattern scanning. Please wait.",
    "pattern":       "Pattern found. Next number is ready. Place your bet.",
    "server_connect": "Connecting to server. Live data syncing.",
    "analysis":      "Analysis in progress. Please wait.",
}


async def gen_one(name, text):
    path = os.path.join(OUT, f"{name}.mp3")
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
            await comm.save(path)
            if os.path.getsize(path) > 500:
                print(f"  {name}.mp3  ({os.path.getsize(path):,} bytes)")
                return True
        except Exception as e:
            print(f"  {name}: retry {attempt+1} ({e})")
        await asyncio.sleep(1.5)
    print(f"  !! {name} FAILED")
    return False


async def generate():
    ok = 0
    for name, text in LINES.items():
        if await gen_one(name, text):
            ok += 1
        await asyncio.sleep(0.4)
    print(f"\nTotal: {ok}/{len(LINES)} ENGLISH MALE audio files")

asyncio.run(generate())
