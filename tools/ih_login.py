import re, sys, requests

S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                                 "AppleWebKit/537.36 (KHTML, like Gecko) "
                                 "Chrome/131.0.0.0 Safari/537.36",
                  "Accept-Language": "en-US,en;q=0.9"})
BASE = "https://indiahost.co"

# 1. GET login page -> token + cookies
r = S.get(BASE + "/dash/login", timeout=30)
print("GET login:", r.status_code, "len", len(r.text), flush=True)
m = re.search(r'name="token"\s+value="([^"]+)"', r.text)
token = m.group(1) if m else ""
print("token:", token[:30], flush=True)
print("cookies:", [c.name for c in S.cookies], flush=True)

# 2. POST without recaptcha first (some WHMCS instances allow it)
for attempt in range(3):
    data = {
        "token": token,
        "username": "techymind108@gmail.com",
        "password": "yunla@4711",
        "rememberme": "on",
        "g-recaptcha-response": "",
    }
    rr = S.post(BASE + "/dash/login", data=data,
                allow_redirects=True, timeout=30,
                headers={"Referer": BASE + "/dash/login"})
    print(f"POST #{attempt+1}:", rr.status_code, rr.url, "len", len(rr.text), flush=True)
    body = rr.text.lower()
    if "invalid" in body or "incorrect" in body:
        # find the error message
        hits = re.findall(r'alert[^>]*>([^<]{5,160})<', rr.text)
        print("  errors:", hits[:5], flush=True)
    if "/dash/login" not in rr.url or "dashboard" in rr.url or "client" in rr.url:
        print("LOGGED IN! final URL:", rr.url, flush=True)
        print(rr.text[:500], flush=True)
        break
else:
    print("LOGIN FAILED (likely reCAPTCHA required)", flush=True)

# persist cookies for later use
import json
with open("tools/ih_cookies.txt", "w") as f:
    json.dump({c.name: c.value for c in S.cookies}, f)
print("cookies saved", flush=True)
