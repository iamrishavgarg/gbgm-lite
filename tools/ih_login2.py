import re, json, os, requests
BASE = "https://indiahost.co"
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                  "Accept-Language": "en-US,en;q=0.9"})
r = S.get(BASE + "/dash/login", timeout=30)
token = re.search(r'name="token"\s+value="([^"]+)"', r.text).group(1)
data = {"token": token, "username": "techymind108@gmail.com", "password": "yunla@4711",
        "rememberme": "on", "g-recaptcha-response": ""}
rr = S.post(BASE + "/dash/login", data=data, allow_redirects=True, timeout=30,
            headers={"Referer": BASE + "/dash/login"})
# show all alert / error blocks
for pat in [r'<div[^>]*class="[^"]*alert[^"]*"[^>]*>([\s\S]{0,500}?)</div>',
            r'class="text-danger"[^>]*>([^<]+)<',
            r'<li>([^<]*(?:invalid|incorrect|error|captcha)[^<]*)</li>']:
    for m in re.findall(pat, rr.text, re.I)[:8]:
        print("ERR:", re.sub(r'\s+', ' ', m).strip()[:300], flush=True)
print("---captcha-related text---", flush=True)
for m in re.findall(r'.{0,80}(?:captcha|recaptcha|robot|verification).{0,80}', rr.text, re.I)[:10]:
    print(re.sub(r'\s+', ' ', m)[:200], flush=True)
print("URL:", rr.url, flush=True)
