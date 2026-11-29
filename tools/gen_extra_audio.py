"""Generate additional situational Hindi voice MP3 files for GBGM Hack Pro."""
import asyncio
import edge_tts
import os

OUT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets', 'audio')
os.makedirs(OUT, exist_ok=True)

VOICE_F = "hi-IN-SwaraNeural"
VOICE_M = "hi-IN-MadhurNeural"

LINES = {
    # Additional situational audio
    "welcome_back": ("आप फिर से आ गए। हैक सिस्टम रेडी है। विंगो खेलने के लिए तैयार हो जाइए।", VOICE_F),
    "bet_placed": ("बेट लगा दी गई है। रिज़ल्ट का इंतज़ार करें।", VOICE_F),
    "round_start": ("नया राउंड शुरू हो रहा है। प्रेडिक्शन रेडी है।", VOICE_F),
    "scanning": ("गेम पैटर्न स्कैन हो रहा है। कृपया प्रतीक्षा करें।", VOICE_F),
    "high_confidence": ("हाई कॉन्फिडेंस प्रेडिक्शन! इस राउंड में बड़ा बेट लगाइए।", VOICE_F),
    "streak_win": ("लगातार तीन विनिंग! एल्गोरिदम बिल्कुल सटीक काम कर रहा है।", VOICE_F),
    "deposit_success": ("डिपॉज़िट सफल! अब हैक फुल एक्सेस मोड में है। विनिंग शुरू होने वाली है।", VOICE_F),
    "low_deposit": ("आपने कम राशि डिपॉज़िट की है। पूरा एक्सेस के लिए दो हज़ार रुपये चाहिए।", VOICE_F),
    "algorithm_update": ("एल्गोरिदम अपडेट हो गया। नई पैटर्न लोड हो रही हैं।", VOICE_F),
    "server_busy": ("सर्वर बिज़ी है। दोबारा कोशिश कर रहे हैं।", VOICE_F),
    "prediction_ready": ("प्रेडिक्शन तैयार है। नंबर, बिग या स्मॉल, और कलर सब कन्फ़र्म है।", VOICE_F),
    "game_over": ("इस राउंड का रिज़ल्ट आ गया। अगला राउंड तैयार हो रहा है।", VOICE_F),
    "timeout_warning": ("सेशन टाइमआउट होने वाला है। एक्टिव रहने के लिए कुछ करें।", VOICE_F),
    "referral": ("अपने दोस्तों को बताइए। रेफरल से आपको एक्स्ट्रा बैलेंस मिलेगा।", VOICE_F),
    "withdrawal": ("विड्रॉल के लिए पहले मिनिमम बेट लगाएँ। उसके बाद पैसे निकाल सकते हैं।", VOICE_F),
    "big_win": ("बहुत बड़ी जीत! आपने शानदार विनिंग हासिल की।", VOICE_F),
    "loss_recover": ("चिंता न करें। एल्गोरिदम अगले राउंड में रिकवरी करेगा।", VOICE_F),
    "vip_access": ("VIP एक्सेस अनलॉक! अब आपको प्रीमियम प्रेडिक्शन मिलेंगी।", VOICE_F),
    "daily_limit": ("आज की लिमिट पूरी हो गई। कल फिर से खेलें।", VOICE_F),
    "bonus_round": ("बोनस राउंड! इस राउंड में डबल विनिंग का चांस है।", VOICE_F),
    
    # Male voice variants for variety
    "m_analysis": ("एनालिसिस प्रोसेस शुरू। पिछले पचास राउंड का डेटा चेक हो रहा है।", VOICE_M),
    "m_predict": ("प्रेडिक्शन इंजन एक्टिव। नेक्स्ट नंबर कैलकुलेट हो रहा है।", VOICE_M),
    "m_connected": ("सर्वर कनेक्शन एस्टैब्लिश। लाइव डेटा स्ट्रीम चालू।", VOICE_M),
    "m_welcome": ("GBGM हैक प्रो में आपका स्वागत है। सिस्टम इनिशियलाइज़ हो रहा है।", VOICE_M),
    "m_deposit": ("फुल एक्सेस के लिए दो हज़ार रुपये डिपॉज़िट करें। गारंटीड विनिंग।", VOICE_M),
    "m_win": ("विजय! प्रेडिक्शन सही निकली। अगला राउंड भी तैयार है।", VOICE_M),
}

async def generate():
    for name, (text, voice) in LINES.items():
        path = os.path.join(OUT, f"{name}.mp3")
        if os.path.exists(path):
            continue
        comm = edge_tts.Communicate(text, voice, rate="-5%", pitch="+0Hz")
        await comm.save(path)
        size = os.path.getsize(path)
        print(f"  {name}.mp3  ({size:,} bytes)")
    print(f"\nTotal: {len(LINES)} extra audio files")

asyncio.run(generate())
