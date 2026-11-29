"""Generate GBGM hack-style app icon — gaming/neon aesthetic like Aryan panel."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, math

SIZES = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

def draw_icon(size):
    s = size * 4  # render at 4x for quality
    img = Image.new('RGBA', (s, s), (0, 0, 0, 255))
    draw = ImageDraw.Draw(img)
    cx, cy = s // 2, s // 2
    p = s / 768.0

    # --- background: dark with radial gradient ---
    for r in range(s // 2, 0, -1):
        frac = r / (s / 2)
        c = int(8 + 15 * frac)
        g = int(2 + 5 * (1 - frac))
        b = int(12 + 20 * (1 - frac))
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(c, g, b, 255))

    # --- outer neon ring (purple + cyan glow) ---
    ring_r = int(s * 0.44)
    ring_w = int(12 * p)
    # purple glow
    glow = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(5):
        offset = i * int(4 * p)
        alpha = 60 - i * 10
        gd.ellipse([cx - ring_r - offset, cy - ring_r - offset, cx + ring_r + offset, cy + ring_r + offset],
                    outline=(160, 50, 255, max(10, alpha)), width=int(3 * p))
    # cyan glow on other side
    for i in range(5):
        offset = i * int(4 * p)
        alpha = 50 - i * 8
        gd.arc([cx - ring_r - offset, cy - ring_r - offset, cx + ring_r + offset, cy + ring_r + offset],
               -60, 120, fill=(0, 220, 255, max(10, alpha)), width=int(3 * p))
    glow = glow.filter(ImageFilter.GaussianBlur(int(6 * p)))
    img = Image.alpha_composite(img, glow)
    draw = ImageDraw.Draw(img)
    # ring itself
    draw.ellipse([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r],
                 outline=(180, 80, 255, 200), width=ring_w)
    draw.arc([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r],
             -50, 110, fill=(0, 200, 255, 200), width=ring_w)

    # --- inner dark circle ---
    inner_r = ring_r - ring_w - int(4 * p)
    draw.ellipse([cx - inner_r, cy - inner_r, cx + inner_r, cy + inner_r],
                 fill=(10, 3, 15, 240))

    # --- "GBGM" main text ---
    fs_main = int(160 * p)
    try:
        font_main = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", fs_main)
    except:
        try:
            font_main = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", fs_main)
        except:
            font_main = ImageFont.load_default()

    text = "GBGM"
    bbox = draw.textbbox((0, 0), text, font=font_main)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx = cx - tw // 2
    ty = cy - th // 2 + int(10 * p)

    # text glow layer
    tglow = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    tgd = ImageDraw.Draw(tglow)
    for i in range(4):
        off = i * int(3 * p)
        tgd.text((tx - off, ty - off), text, fill=(255, 50, 50, 50), font=font_main)
        tgd.text((tx + off, ty + off), text, fill=(255, 50, 50, 50), font=font_main)
    tglow = tglow.filter(ImageFilter.GaussianBlur(int(8 * p)))
    img = Image.alpha_composite(img, tglow)
    draw = ImageDraw.Draw(img)

    # text shadow
    draw.text((tx + int(3 * p), ty + int(3 * p)), text, fill=(40, 0, 10, 220), font=font_main)
    # gradient text effect: draw in gold then red overlay
    draw.text((tx, ty), text, fill=(255, 220, 80, 255), font=font_main)
    # red highlight on bottom half
    mask = Image.new('L', (s, s), 0)
    md = ImageDraw.Draw(mask)
    md.text((tx, ty), text, fill=255, font=font_main)
    red_layer = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    rd = ImageDraw.Draw(red_layer)
    rd.text((tx, ty), text, fill=(255, 60, 40, 130), font=font_main)
    # apply only to bottom half of text
    half_mask = Image.new('L', (s, s), 0)
    hmd = ImageDraw.Draw(half_mask)
    hmd.rectangle([0, ty + th // 2, s, s], fill=255)
    combined_mask = Image.new('L', (s, s), 0)
    for x_px in range(s):
        for y_px in range(min(ty + th + 10, s)):
            if y_px >= ty + th // 2:
                mv = mask.getpixel((x_px, y_px))
                if mv > 0:
                    combined_mask.putpixel((x_px, y_px), mv)
    # skip pixel-by-pixel, just overlay red
    img = Image.alpha_composite(img, red_layer)
    draw = ImageDraw.Draw(img)

    # --- "HACK" subtitle with red glow ---
    fs_sub = int(55 * p)
    try:
        font_sub = ImageFont.truetype("C:/Windows/Fonts/impact.ttf", fs_sub)
    except:
        try:
            font_sub = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", fs_sub)
        except:
            font_sub = ImageFont.load_default()

    sub = "HACK PRO"
    bbox2 = draw.textbbox((0, 0), sub, font=font_sub)
    sw = bbox2[2] - bbox2[0]
    sh = bbox2[3] - bbox2[1]
    sx = cx - sw // 2
    sy = ty + th + int(8 * p)

    # subtitle glow
    sglow = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    sgd = ImageDraw.Draw(sglow)
    sgd.text((sx, sy), sub, fill=(255, 30, 30, 100), font=font_sub)
    sglow = sglow.filter(ImageFilter.GaussianBlur(int(6 * p)))
    img = Image.alpha_composite(img, sglow)
    draw = ImageDraw.Draw(img)
    draw.text((sx, sy), sub, fill=(255, 50, 50, 240), font=font_sub)

    # --- "WINGO" small label above GBGM ---
    fs_top = int(40 * p)
    try:
        font_top = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", fs_top)
    except:
        font_top = ImageFont.load_default()
    top = "⚡ WINGO ⚡"
    bbox3 = draw.textbbox((0, 0), top, font=font_top)
    topw = bbox3[2] - bbox3[0]
    topx = cx - topw // 2
    topy = ty - int(50 * p)
    draw.text((topx, topy), top, fill=(0, 220, 255, 200), font=font_top)

    # --- corner sparkle dots ---
    for angle_deg in range(0, 360, 30):
        angle = math.radians(angle_deg)
        dr = ring_r + int(20 * p)
        dx = cx + int(dr * math.cos(angle))
        dy = cy + int(dr * math.sin(angle))
        dot_r = int(3 * p)
        draw.ellipse([dx - dot_r, dy - dot_r, dx + dot_r, dy + dot_r],
                     fill=(255, 255, 255, 80))

    # downscale with antialiasing
    img = img.convert('RGB')
    img = img.resize((size, size), Image.LANCZOS)
    return img


base = os.path.join(os.path.dirname(__file__), '..', 'apk-build', 'res')
design = os.path.join(os.path.dirname(__file__), '..', 'design')
for folder, sz in SIZES.items():
    out_dir = os.path.join(base, folder)
    os.makedirs(out_dir, exist_ok=True)
    icon = draw_icon(sz)
    path = os.path.join(out_dir, 'ic_launcher.png')
    icon.save(path, 'PNG')
    print(f'{folder}: {sz}x{sz} -> {path}')
    build_dir = os.path.join(base, '..', 'build', 'apk', 'res', folder)
    os.makedirs(build_dir, exist_ok=True)
    icon.save(os.path.join(build_dir, 'ic_launcher.png'), 'PNG')

draw_icon(512).save(os.path.join(design, 'icon-xxxhdpi.png'), 'PNG')
print('done — preview at design/icon-xxxhdpi.png')
