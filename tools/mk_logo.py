from PIL import Image
import os
base = r"C:\Users\RISHAV GARG\Projects\_hacks\gbgm-lite\design"
src = os.path.join(base, "icon-chatgpt.png")
img = Image.open(src).convert("RGBA")
w, h = img.size
s = min(w, h)
img = img.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
out = os.path.join(base, "logo-256.png")
img.resize((256, 256), Image.LANCZOS).save(out)
print("saved", out, os.path.getsize(out), "bytes")
