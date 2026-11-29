"""Generate all Hindi voice MP3 files for GBGM Hack Pro using edge-tts."""
import asyncio
import edge_tts
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE = "hi-IN-SwaraNeural"  # Female Hindi voice - clear and professional

LINES = {
    # Splash / opening
    "splash": "GBGM हैक प्रो में आपका स्वागत है। सिस्टम लोड हो रहा है। कृपया प्रतीक्षा करें।",
    
    # Home page - new account
    "home_new": "आपका नया अकाउंट बन चुका है। अकाउंट एक्टिव करने के लिए तीन सौ रुपये डिपॉज़िट करें।",
    
    # Low balance - lock
    "low_balance": "आपका बैलेंस कम है। हैक को एक्टिव करने के लिए कम से कम तीन सौ रुपये डिपॉज़िट करें।",
    
    # Demo starting
    "demo_start": "डेमो एनालिसिस शुरू हो रही है। पाँच फ्री राउंड देखें, हर नतीजा सौ प्रतिशत सही दिखेगा।",
    
    # Demo winning - encourage deposit
    "demo_win": "देखिए! लगातार विनिंग आ रही है। यह हैक बिल्कुल सटीक है। फुल एक्सेस के लिए दो हज़ार रुपये डिपॉज़िट करें।",
    
    # Demo results amazing
    "demo_amazing": "शानदार! तीन में से तीन सही। यह एल्गोरिदम कभी गलत नहीं होता। अभी डिपॉज़िट करें और असली पैसे कमाएँ।",
    
    # Deposit page
    "deposit": "अब दो हज़ार रुपये जमा करें। इसके बाद हैक का एल्गोरिदम पूरी तरह चलेगा और आपको हर राउंड में विजय मिलेगी।",
    
    # After deposit - hack activating
    "hack_activate": "डिपॉज़िट कन्फ़र्म। हैक एक्टिवेट हो रहा है। सर्वर से कनेक्ट हो रहा है। कृपया प्रतीक्षा करें।",
    
    # Live prediction
    "live_predict": "लाइव प्रेडिक्शन रेडी है। बेट लगाइए। यह नंबर सौ प्रतिशत कन्फ़र्म है।",
    
    # Win confirmation
    "win": "बधाई हो! विजय कन्फ़र्म। अगला राउंड पहले से तैयार है।",
    
    # Analysis running
    "analysis": "एनालिसिस चल रही है। पिछले पैटर्न स्कैन हो रहे हैं। कृपया प्रतीक्षा करें।",
    
    # Server connecting
    "server_connect": "सर्वर से कनेक्ट हो रहा है। लाइव डेटा सिंक हो रहा है।",
    
    # Unlock required
    "unlock": "हैक लॉक है। अनलॉक करने के लिए डिपॉज़िट बटन दबाएँ।",
    
    # Pattern found
    "pattern": "पैटर्न मिल गया! अगला नंबर रेडी है। बेट लगाइए, विनिंग पक्की है।",
}

async def generate():
    for name, text in LINES.items():
        path = os.path.join(OUT, f"{name}.mp3")
        comm = edge_tts.Communicate(text, VOICE, rate="-5%", pitch="+0Hz")
        await comm.save(path)
        size = os.path.getsize(path)
        print(f"  {name}.mp3  ({size:,} bytes)")
    print(f"\nTotal: {len(LINES)} audio files generated")

asyncio.run(generate())
