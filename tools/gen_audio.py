"""Generate all Hindi MALE-voice MP3 files for GBGM Hack Pro using edge-tts.
Audios are tied to the live tracking state (one clean line per real situation)."""
import asyncio
import edge_tts
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE = "hi-IN-MadhurNeural"  # MALE Hindi voice - confident, professional

LINES = {
    # App open / splash
    "splash": "GBGM हैक प्रो में आपका स्वागत है। सिस्टम लोड हो रहा है।",

    # Home - new account registered
    "home_new": "अकाउंट तैयार है। हैक चालू करने के लिए विन गो गेम खोलें।",

    # Returning user
    "welcome_back": "वापसी पर स्वागत है। हैक सिस्टम तैयार है।",

    # Balance low - locked
    "unlock": "बैलेंस कम है। हैक अनलॉक करने के लिए डिपॉज़िट करें।",
    "low_balance": "आपका बैलेंस कम है। कम से कम तीन सौ रुपये डिपॉज़िट करें।",

    # Demo phase
    "demo_start": "डेमो शुरू। अगले पाँच राउंड फ्री में देखें, हर नतीजा सही आएगा।",
    "demo_win": "देखिए, विनिंग आ रही है। हैक बिल्कुल सटीक है।",
    "demo_amazing": "शानदार, लगातार सही। अब दो हज़ार रुपये डिपॉज़िट करके फुल एक्सेस लें।",

    # Deposit push
    "deposit": "दो हज़ार रुपये जमा करें। उसके बाद लाइव प्रेडिक्शन चालू होगी।",

    # After 2000 deposit
    "hack_activate": "डिपॉज़िट कन्फ़र्म। हैक एक्टिवेट हो गया है।",
    "live_predict": "लाइव प्रेडिक्शन तैयार है। यह नंबर कन्फ़र्म है, बेट लगाइए।",
    "win": "बधाई हो, विजय कन्फ़र्म।",

    # Random / live-server phase (periodic, male)
    "m_analysis": "एनालिसिस चल रही है। पिछला पैटर्न स्कैन हो रहा है।",
    "m_predict": "प्रेडिक्शन इंजन एक्टिव। अगला नंबर कैलकुलेट हो रहा है।",
    "scanning": "गेम पैटर्न स्कैन हो रहा है।",
    "pattern": "पैटर्न मिल गया। अगला नंबर तैयार है।",
    "server_connect": "सर्वर से कनेक्ट हो रहा है। लाइव डेटा सिंक हो रहा है।",
    "analysis": "एनालिसिस चल रही है। कृपया प्रतीक्षा करें।",
}

async def generate():
    for name, text in LINES.items():
        path = os.path.join(OUT, f"{name}.mp3")
        comm = edge_tts.Communicate(text, VOICE, rate="-3%", pitch="+0Hz")
        await comm.save(path)
        size = os.path.getsize(path)
        print(f"  {name}.mp3  ({size:,} bytes)")
    print(f"\nTotal: {len(LINES)} MALE-voice audio files generated")

asyncio.run(generate())
