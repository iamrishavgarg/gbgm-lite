"""GBGM Predixo — MALE-voice Hinglish MP3 audio (edge-tts).
Natural Hindi + English mix (Hinglish), confident hack-style delivery,
tied to the live tracking state. One clean line per real situation."""
import asyncio
import edge_tts
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE = "hi-IN-MadhurNeural"   # MALE Hindi voice — reads Hinglish cleanly
RATE = "+2%"                    # slightly brisk, confident
PITCH = "+0Hz"

# Hinglish lines: Hindi sentence flow + English tech words (demo, deposit,
# hack, activate, prediction, confirm, bet, live, server, pattern).
LINES = {
    "splash":       "जीबीजीएम प्रेडिक्सो में आपका स्वागत है। सिस्टम लोड हो रहा है, रेडी हो जाइए।",
    "home_new":     "अकाउंट रेडी है। हैक स्टार्ट करने के लिए विन गो गेम ओपन करें।",
    "welcome_back": "वेलकम बैक! प्रेडिक्सो हैक सिस्टम रेडी है।",
    "unlock":       "बैलेंस लो है। हैक अनलॉक करने के लिए डिपॉज़िट करें।",
    "low_balance":  "आपका बैलेंस कम है। कम से कम तीन सौ रुपये डिपॉज़िट करें।",
    "demo_start":   "डेमो स्टार्ट हो गया। नेक्स्ट पाँच राउंड फ्री में देखिए, हर रिज़ल्ट सही आएगा।",
    "demo_win":     "देखिए, विनिंग आ रही है! ये हैक बिल्कुल एक्यूरेट है।",
    "demo_amazing": "शानदार! लगातार सही प्रेडिक्शन। अब दो हज़ार रुपये डिपॉज़िट करके फुल एक्सेस लीजिए।",
    "deposit":      "दो हज़ार रुपये डिपॉज़िट करें। उसके बाद लाइव प्रेडिक्शन स्टार्ट हो जाएगी।",
    "hack_activate":"डिपॉज़िट कन्फ़र्म! हैक एक्टिवेट हो गया है, सर्वर से कनेक्ट हो रहा है।",
    "live_predict": "लाइव प्रेडिक्शन रेडी है। ये नंबर हंड्रेड परसेंट कन्फ़र्म है, बेट लगाइए।",
    "win":          "कॉन्ग्रेचुलेशन्स! विनिंग कन्फ़र्म। अगला राउंड भी रेडी है।",
    "m_analysis":   "एनालिसिस चल रही है। प्रीवियस पैटर्न स्कैन हो रहा है।",
    "m_predict":    "प्रेडिक्शन इंजन एक्टिव है। नेक्स्ट नंबर कैलकुलेट हो रहा है।",
    "scanning":     "गेम पैटर्न स्कैन हो रहा है, प्लीज़ वेट करें।",
    "pattern":      "पैटर्न मिल गया! नेक्स्ट नंबर रेडी है, बेट लगाइए।",
    "server_connect":"सर्वर से कनेक्ट हो रहा है। लाइव डेटा सिंक हो रहा है।",
    "analysis":     "एनालिसिस प्रोसेस चल रहा है। प्लीज़ वेट करें।",
}

async def gen_one(name, text):
    path = os.path.join(OUT, f"{name}.mp3")
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
            await asyncio.wait_for(comm.save(path), timeout=25)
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
    print(f"\nTotal: {ok}/{len(LINES)} Hinglish MALE audio files")

asyncio.run(generate())
