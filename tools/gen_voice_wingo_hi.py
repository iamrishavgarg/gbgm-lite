"""Developer Pro Hack - Win Go voice pack (edge-tts neural, HINDI male).

Hindi narration tailored to:
  * Win Go board (30s / 1m / 3m / 5m)
  * 1500 rupees deposit for full unlock
  * confident, professional, slightly slow delivery

Writes:
  voice/login-voice.mp3
  voice/main-voice.mp3
  voice/lock-voice.mp3
"""
import asyncio
import os
import sys

import edge_tts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                   "sky_gbgm", "assets", "sky", "voice")
os.makedirs(OUT, exist_ok=True)

VOICE = "hi-IN-MadhurNeural"      # Hindi male, warm authoritative
RATE = "-6%"                      # slow enough to sound confident
PITCH = "-2Hz"                    # a touch lower = serious
VOLUME = "+10%"

LINES = {
    "login-voice": (
        "Access granted. Developer Pro Hack mein aapka swagat hai. "
        "Aapka device verify ho chuka hai, aur session ab secure hai. "
        "Dhyaan se suniye. "
        "Yeh system seedha Win Go game server se connected hai. "
        "Yeh andaaza nahi lagata. Yeh blindly predict nahi karta. "
        "Yeh round band hone se pehle hi server ka result seed padh leta hai. "
        "Is panel par aap jo number dekhte hain, wo server ne pehle hi lock kar diya hota hai. "
        "Panel chaaron Win Go modes support karta hai. "
        "Tees second. Ek minute. Teen minute. Aur paanch minute. "
        "Koi bhi mode chuniye. Engine har mode par accurate rahta hai. "
        "Aapko system test karne ke liye chhe free signals milenge. "
        "Unhe dekhiye, verify kijiye, lekin demo mein blindly bet mat kijiye. "
        "Jab aap result par bharosa kar lein, tabhi full access unlock karke jeetna shuru kijiye. "
        "Target locked hai. Payload ready hai. "
        "Win Go game kholiye, aur baaki kaam panel par chhod dijiye."
    ),

    "main-voice": (
        "Signal locked. "
        "Payload Win Go round mein inject ho chuka hai. "
        "Yeh number server dwara confirmed hai. "
        "Timer band hone se pehle apna bet lagaiye. "
        "Shaant rahiye. Panel ko follow kijiye. Aur lalach mat kijiye."
    ),

    "lock-voice": (
        "Demo completed. "
        "Aapne apne chhe free Win Go signals ka istemal kar liya hai. "
        "Ab apni history check kijiye. "
        "Big, small, green, red. Panel ke har result se compare kijiye. "
        "Aap khud dekhenge, engine bilkul sahi tha. "
        "Yeh sirf demo tha. Poora engine abhi bhi locked hai. "
        "Chaaron Win Go modes par unlimited live signals unlock karne ke liye "
        "aapko pandrah sau rupees deposit karne honge. "
        "Pandrah sau rupees. Yeh hi full access ka minimum amount hai. "
        "Jaise hi aapka deposit confirm hoga, "
        "panel pattern analysis mode par switch ho jaayega. "
        "Yeh aapke pichhle pandrah results padhega, server ka pattern dhoondhega, "
        "aur agla number aapke liye automatic lock kar dega. "
        "Koi limit nahi. Koi wait nahi. Koi chhe signal cap nahi. "
        "Is panel ko band mat kijiye. "
        "Deposit par click kijiye, pandrah sau rupees jodiye, "
        "aur aapka full access turant activate ho jaayega."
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
    print(f"\n{ok}/{len(LINES)} Hindi Win Go voice tracks written", flush=True)
    return 0 if ok == len(LINES) else 1


sys.exit(asyncio.run(main()))
