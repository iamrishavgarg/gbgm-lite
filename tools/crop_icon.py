"""Crop browser screenshot to icon area and generate all Android densities."""
from PIL import Image, ImageChops
import os

SIZES = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

src = r"C:\Users\RISHAV~1\AppData\Local\Temp\opencode-browser-TV489X\0\screenshot.jpeg"
img = Image.open(src).convert('RGB')
print(f"source: {img.size}")

# Find bounding box of non-black content
bg = Image.new('RGB', img.size, (0, 0, 0))
diff = ImageChops.difference(img, bg)
# threshold to handle near-black pixels from JPEG compression
from PIL import ImageOps
gray = diff.convert('L')
# anything above brightness 8 is content
bbox = gray.point(lambda x: 255 if x > 8 else 0).getbbox()
print(f"content bbox: {bbox}")

if bbox:
    # Add small padding
    pad = 4
    x1 = max(0, bbox[0] - pad)
    y1 = max(0, bbox[1] - pad)
    x2 = min(img.width, bbox[2] + pad)
    y2 = min(img.height, bbox[3] + pad)
    # Make it square
    w = x2 - x1
    h = y2 - y1
    s = max(w, h)
    # Center the content in the square
    cx = (x1 + x2) // 2
    cy = (y1 + y2) // 2
    x1 = max(0, cx - s // 2)
    y1 = max(0, cy - s // 2)
    x2 = x1 + s
    y2 = y1 + s
    if x2 > img.width: x2 = img.width; x1 = x2 - s
    if y2 > img.height: y2 = img.height; y1 = y2 - s
    icon = img.crop((x1, y1, x2, y2))
else:
    icon = img

print(f"icon crop: {icon.size}")

base = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'res')
design = os.path.join(os.path.dirname(__file__), '..', 'design')

for folder, sz in SIZES.items():
    out_dir = os.path.join(base, folder)
    os.makedirs(out_dir, exist_ok=True)
    resized = icon.resize((sz, sz), Image.LANCZOS)
    path = os.path.join(out_dir, 'ic_launcher.png')
    resized.save(path, 'PNG')
    print(f'{folder}: {sz}x{sz}')
    build_dir = os.path.join(base, '..', 'build', 'apk', 'res', folder)
    os.makedirs(build_dir, exist_ok=True)
    resized.save(os.path.join(build_dir, 'ic_launcher.png'), 'PNG')

icon.resize((512, 512), Image.LANCZOS).save(os.path.join(design, 'icon-xxxhdpi.png'), 'PNG')
print('done')
