"""Developer Pro Hack - Balochi-style voice pack (Pakistani Urdu male).

Keeps the EXACT reference tone/pacing user liked (deep, slow, dramatic)
and applies only the content updates asked for:
  * Aviator -> Win Go
  * 2 demo signals -> 6 demo signals
  * 3,110 Rs / 2,000 Rs -> 1,500 Rs

Voice: ur-PK-AsadNeural (Pakistani Urdu male, warm authoritative).
Rate/pitch tuned to match the original Balochi narration feel.
"""
import asyncio
import os
import sys

import edge_tts

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                   "sky_gbgm", "assets", "sky", "voice")
os.makedirs(OUT, exist_ok=True)

VOICE  = "ur-PK-AsadNeural"
VOLUME = "+10%"

TRACKS = {
    "login-voice": {
        "rate": "-10%",
        "pitch": "-3Hz",
        "text": (
            "نیا اکاؤنٹ کیوں ضروری ہے؟ "
            "ڈیمو کے لیے نیا نمبر لے کر اکاؤنٹ رجسٹر کریں۔ "
            "نئے اکاؤنٹ پر ہی Win Go کے چھ ڈیمو سگنل دیے جاتے ہیں۔ "
            "نئے اکاؤنٹ سے Win Go گیم کھولو گے تو پینل میں جو نمبر بتایا جائے گا، "
            "Win Go اسی پر پھٹے گا۔ "
            "یہ چھ ڈیمو اسی لیے ہیں کہ پہلے کنفرم کر لو کہ کام کر رہا ہے یا نہیں۔ "
            "اگر وہ چھ کے چھ سگنل سیدھے اسی نمبر پر پھٹ جائیں، تبھی آگے بڑھنا ہے، ورنہ نہیں۔"
        ),
    },

    "main-voice": {
        "rate": "-8%",
        "pitch": "-2Hz",
        "text": (
            "بلوچی ہیکر تمہارا نقصان کبھی نہیں چاہے گا۔ "
            "ابھی ڈپازٹ مت کرو۔ "
            "پہلے ڈیمو والے بٹن پر کلک کرو اور ڈیمو چیک کرو۔ "
            "کام کر رہا ہو، تبھی ڈپازٹ کرو۔"
        ),
    },

    "lock-voice": {
        "rate": "-10%",
        "pitch": "-4Hz",
        "text": (
            "آپ نے اگر ڈیمو یوز کر لیا ہے اور ڈیمو صحیح طرح سے چل رہا ہے، "
            "تو اس کو آگے بڑھانے کے لیے پندرہ سو روپے کا ڈپازٹ کریں "
            "اور ہیک کو ان لاک کریں۔ "
            "پندرہ سو ہی کیوں؟ "
            "کیونکہ یہ وہ واحد رقم ہے جو سسٹم سے ریٹرن ہو کر آئی ہے۔ "
            "Win Go کی پرائیویٹ جے سون فائل میں بس یہی ایک اماؤنٹ لکھی ہوئی ہے، "
            "اور فائل صرف اسی فگر سے میچ ہوتی ہے۔ "
            "جس لمحے یہ رقم تمہارے اکاؤنٹ میں جاتی ہے، "
            "فائل sleep سے ایکٹو ہو جاتی ہے، "
            "اور فائل ایکٹو ہو تبھی نمبر فائر کرتا "
            "اور اے پی آئی کو سیدھا ہیک کرتا ہے۔"
        ),
    },
}


async def gen_one(name: str, spec: dict) -> bool:
    path = os.path.join(OUT, f"{name}.mp3")
    for attempt in range(5):
        try:
            comm = edge_tts.Communicate(spec["text"], VOICE,
                                        rate=spec["rate"], pitch=spec["pitch"],
                                        volume=VOLUME)
            await comm.save(path)
            size = os.path.getsize(path)
            if size > 20000:
                print(f"  OK  {name}.mp3  ({size:,} bytes)  "
                      f"rate={spec['rate']} pitch={spec['pitch']}", flush=True)
                return True
            print(f"  .. {name}: too small ({size}), retry", flush=True)
        except Exception as exc:                      # noqa: BLE001
            print(f"  .. {name}: retry {attempt + 1} ({exc})", flush=True)
        await asyncio.sleep(2)
    print(f"  !! {name} FAILED", flush=True)
    return False


async def main() -> int:
    print(f"voice={VOICE} vol={VOLUME}", flush=True)
    print(f"out={OUT}", flush=True)
    ok = 0
    for name, spec in TRACKS.items():
        if await gen_one(name, spec):
            ok += 1
        await asyncio.sleep(0.6)
    print(f"\n{ok}/{len(TRACKS)} Balochi-style Win Go voice tracks written", flush=True)
    return 0 if ok == len(TRACKS) else 1


sys.exit(asyncio.run(main()))
