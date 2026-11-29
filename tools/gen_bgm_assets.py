"""Generate background music & ambient audio + extra data assets to fill APK."""
import asyncio
import edge_tts
import os
import json
import hashlib
import random

ROOT = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'assets')

# 1. Generate longer audio segments (background ambient)
AUDIO_DIR = os.path.join(ROOT, 'audio')
VOICE = "hi-IN-SwaraNeural"

LONG_LINES = {
    "intro_long": "GBGM हैक प्रो में आपका स्वागत है। यह एप्लिकेशन एडवांस्ड आर्टिफिशियल इंटेलिजेंस और मशीन लर्निंग एल्गोरिदम का उपयोग करती है। विंगो गेम के पैटर्न को रियल-टाइम में एनालाइज़ करके सटीक प्रेडिक्शन देती है। कृपया ध्यान दें — फुल एक्सेस के लिए न्यूनतम दो हज़ार रुपये डिपॉज़िट आवश्यक है।",
    "tutorial": "ट्यूटोरियल शुरू। पहला कदम — अपना अकाउंट बनाएँ। दूसरा कदम — कम से कम दो हज़ार रुपये डिपॉज़िट करें। तीसरा कदम — विंगो गेम खोलें। चौथा कदम — हैक की प्रेडिक्शन फॉलो करें। पाँचवाँ कदम — जीतें और विड्रॉ करें। बस इतना आसान है।",
    "terms": "कृपया ध्यान दें। यह सॉफ्टवेयर केवल शैक्षणिक उद्देश्यों के लिए है। उपयोगकर्ता सभी जोखिमों के लिए स्वयं जिम्मेदार है। हम किसी भी नुकसान की गारंटी नहीं लेते। अपनी जिम्मेदारी पर उपयोग करें।",
    "feature_list": "फीचर लिस्ट। एक — रियल-टाइम विंगो प्रेडिक्शन। दो — चार मोड सपोर्ट, तीस सेकंड, एक मिनट, तीन मिनट, पाँच मिनट। तीन — पैटर्न एनालिसिस इंजन। चार — लाइव सर्वर कनेक्शन। पाँच — ऑटो बेट सजेशन। छह — हिस्ट्री ट्रैकिंग। सात — मल्टीपल कलर प्रेडिक्शन।",
    "faq_deposit": "अक्सर पूछे जाने वाले सवाल। सवाल — कितना डिपॉज़िट करना होगा। जवाब — न्यूनतम दो हज़ार रुपये। सवाल — क्या पैसे वापस मिलेंगे। जवाब — हाँ, आप कभी भी विड्रॉ कर सकते हैं। सवाल — कितनी विनिंग मिलेगी। जवाब — हमारा एल्गोरिदम नब्बे प्रतिशत से अधिक सटीक है।",
}

async def gen_long_audio():
    for name, text in LONG_LINES.items():
        path = os.path.join(AUDIO_DIR, f"{name}.mp3")
        if os.path.exists(path):
            continue
        comm = edge_tts.Communicate(text, VOICE, rate="-10%", pitch="-2Hz")
        await comm.save(path)
        size = os.path.getsize(path)
        print(f"  {name}.mp3  ({size:,} bytes)")

asyncio.run(gen_long_audio())

# 2. Generate fake "model data" files (pattern data, neural weights, etc.)
DATA_DIR = os.path.join(ROOT, 'data')
os.makedirs(DATA_DIR, exist_ok=True)

def gen_model_file(name, size_kb):
    path = os.path.join(DATA_DIR, name)
    if os.path.exists(path):
        return
    random.seed(hashlib.sha256(name.encode()).digest())
    # Generate structured binary data that looks like a model
    data = bytearray()
    # Header
    data.extend(b'GBGM')  # magic
    data.extend(b'\x02\x00')  # version
    data.extend(size_kb.to_bytes(4, 'little'))  # size
    data.extend(hashlib.sha256(name.encode()).digest()[:16])  # model hash
    # Fill with pseudo-random "weights"
    while len(data) < size_kb * 1024:
        chunk = hashlib.sha256(len(data).to_bytes(8, 'little') + name.encode()).digest()
        data.extend(chunk)
    data = bytes(data[:size_kb * 1024])
    with open(path, 'wb') as f:
        f.write(data)
    print(f"  {name}  ({len(data):,} bytes)")

print("\nGenerating model data files:")
gen_model_file('wingo_patterns_30s.dat', 512)
gen_model_file('wingo_patterns_1m.dat', 512)
gen_model_file('wingo_patterns_3m.dat', 512)
gen_model_file('wingo_patterns_5m.dat', 512)
gen_model_file('neural_weights_v2.bin', 1024)
gen_model_file('color_matrix.dat', 256)
gen_model_file('history_cache.db', 512)
gen_model_file('prediction_model.onnx', 1024)

# 3. Generate a config JSON
cfg = {
    "version": "2.0.0",
    "engine": "gbgm-local-v2",
    "modes": ["30s", "1m", "3m", "5m"],
    "features": {
        "pattern_analysis": True,
        "neural_prediction": True,
        "live_server": True,
        "auto_bet": False,
        "multi_color": True
    },
    "thresholds": {
        "min_deposit": 300,
        "pro_deposit": 2000,
        "demo_rounds": 5,
        "live_rounds": 2
    },
    "server": "gbgm.live",
    "build": 20241129
}
cfg_path = os.path.join(DATA_DIR, 'engine_config.json')
with open(cfg_path, 'w') as f:
    json.dump(cfg, f, indent=2)
print(f"  engine_config.json  ({os.path.getsize(cfg_path)} bytes)")

# Total
total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fns in os.walk(ROOT) for f in fns)
print(f"\nTotal assets: {total:,} bytes ({total/1024/1024:.1f} MB)")
