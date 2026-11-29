"""Generate GBGM hack-style app icons at all Android densities."""
from PIL import Image, ImageDraw, ImageFont
import os, math

SIZES = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

def draw_icon(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    p = size / 192.0  # scale factor relative to xxxhdpi

    # rounded rect background - dark gradient effect
    r = int(38 * p)
    # outer glow
    for i in range(3):
        offset = (3 - i) * p
        c = int(20 + i * 15)
        draw.rounded_rectangle([offset, offset, size - offset - 1, size - offset - 1],
                               radius=r, fill=(c, 5, 15, 200))
    # main bg
    draw.rounded_rectangle([int(2*p), int(2*p), size - int(2*p) - 1, size - int(2*p) - 1],
                           radius=r, fill=(12, 2, 8, 255))
    # red gradient glow at top
    for y in range(int(size * 0.45)):
        alpha = int(60 * (1 - y / (size * 0.45)))
        draw.line([(int(10*p), y), (size - int(10*p), y)], fill=(180, 20, 40, alpha))
    # gold border accent
    draw.rounded_rectangle([int(3*p), int(3*p), size - int(3*p) - 1, size - int(3*p) - 1],
                           radius=r - int(1*p), outline=(255, 200, 80, 180), width=max(1, int(1.5*p)))

    # text "GBGM"
    fs = int(52 * p)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", fs)
    except:
        try:
            font = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", fs)
        except:
            font = ImageFont.load_default()

    text = "GBGM"
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = (size - tw) // 2
    ty = int(size * 0.22)

    # text shadow
    draw.text((tx + int(2*p), ty + int(2*p)), text, fill=(80, 10, 5, 200), font=font)
    # gold text
    draw.text((tx, ty), text, fill=(255, 215, 90, 255), font=font)

    # subtitle "HACK" below
    fs2 = int(18 * p)
    try:
        font2 = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", fs2)
    except:
        font2 = ImageFont.load_default()
    sub = "HACK"
    bbox2 = draw.textbbox((0, 0), sub, font=font2)
    sw = bbox2[2] - bbox2[0]
    sx = (size - sw) // 2
    sy = ty + th + int(6 * p)
    # red subtitle
    draw.text((sx, sy), sub, fill=(255, 60, 60, 220), font=font2)

    # small circuit dots
    for i in range(6):
        cx = int((20 + i * 30) * p)
        cy = size - int(16 * p)
        dr = max(1, int(2 * p))
        draw.ellipse([cx - dr, cy - dr, cx + dr, cy + dr], fill=(255, 200, 80, 100))
        if i < 5:
            draw.line([(cx + dr, cy), (cx + int(28*p), cy)], fill=(255, 200, 80, 40), width=max(1, int(p)))

    return img.convert('RGB')


base = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'res')
design = os.path.join(os.path.dirname(__file__), '..', 'design')
for folder, sz in SIZES.items():
    out_dir = os.path.join(base, folder)
    os.makedirs(out_dir, exist_ok=True)
    icon = draw_icon(sz)
    path = os.path.join(out_dir, 'ic_launcher.png')
    icon.save(path, 'PNG')
    print(f'{folder}: {sz}x{sz} -> {path}')
    # also save build/apk copy
    build_dir = os.path.join(base, '..', 'build', 'apk', 'res', folder)
    os.makedirs(build_dir, exist_ok=True)
    icon.save(os.path.join(build_dir, 'ic_launcher.png'), 'PNG')

# save xxxhdpi to design folder too
draw_icon(192).save(os.path.join(design, 'icon-xxxhdpi.png'), 'PNG')
print('done')
