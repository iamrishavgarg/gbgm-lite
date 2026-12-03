"""Developer Pro Hack - launcher icon generator.

Draws the hooded-developer badge (same language as assets/sky/logo.svg) at 4x
and downsamples, so the edges stay clean at every launcher density.

Writes res/mipmap-*/ic_launcher.png + ic_launcher_round.png and a 512px master.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "sky_gbgm", "res")

SS = 4          # supersample factor
S = 256 * SS    # master working size

RED = (255, 36, 64)
RED_LT = (255, 141, 157)
RED_DK = (138, 10, 28)
HOOD_HI = (58, 17, 25)
HOOD_LO = (10, 2, 6)
WHITE = (255, 255, 255)

DENSITIES = [
    ("mipmap-mdpi", 48),
    ("mipmap-hdpi", 72),
    ("mipmap-xhdpi", 96),
    ("mipmap-xxhdpi", 144),
    ("mipmap-xxxhdpi", 192),
]


def font(px):
    for name in ("consolab.ttf", "arialbd.ttf", "seguibl.ttf", "segoeuib.ttf"):
        p = os.path.join(r"C:\Windows\Fonts", name)
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, px)
            except OSError:
                pass
    return ImageFont.load_default()


def radial_bg(size, inner, outer):
    """Dark radial body so the badge does not look flat."""
    img = Image.new("RGB", (size, size), outer)
    d = ImageDraw.Draw(img)
    steps = 64
    for i in range(steps, 0, -1):
        t = i / steps
        r = int(size / 2 * t)
        col = tuple(int(outer[c] + (inner[c] - outer[c]) * (1 - t) ** 1.6) for c in range(3))
        d.ellipse([size / 2 - r, size / 2 - r, size / 2 + r, size / 2 + r], fill=col)
    return img


def dashed_ring(d, cx, cy, r, width, colour, dashes, gap_ratio, phase=0.0):
    step = 360.0 / dashes
    on = step * (1 - gap_ratio)
    for i in range(dashes):
        a0 = phase + i * step
        d.arc([cx - r, cy - r, cx + r, cy + r], a0, a0 + on, fill=colour, width=width)


def build():
    cx = cy = S / 2
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # --- body ---
    body = radial_bg(S, (46, 10, 20), (8, 2, 5)).convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, S - 1, S - 1], fill=255)
    base.paste(body, (0, 0), mask)

    d = ImageDraw.Draw(base)

    # --- outer crimson rim ---
    rim = int(9 * SS)
    d.ellipse([rim / 2, rim / 2, S - rim / 2, S - rim / 2], outline=RED, width=rim)
    d.ellipse([rim * 1.6, rim * 1.6, S - rim * 1.6, S - rim * 1.6],
              outline=RED_DK, width=max(1, int(2 * SS)))

    # --- dashed scanner rings ---
    dashed_ring(d, cx, cy, S * 0.405, int(3.4 * SS), RED, 14, 0.42, 8)
    dashed_ring(d, cx, cy, S * 0.355, int(2.2 * SS), RED_LT, 26, 0.55, 0)

    # --- hooded developer ---
    def P(x, y):
        return (S * x, S * y)

    def smooth(pts, iters=3):
        """Chaikin corner cutting - turns the polygon into a soft silhouette."""
        for _ in range(iters):
            out = [pts[0]]
            for i in range(len(pts) - 1):
                ax, ay = pts[i]
                bx, by = pts[i + 1]
                out.append((ax * .75 + bx * .25, ay * .75 + by * .25))
                out.append((ax * .25 + bx * .75, ay * .25 + by * .75))
            out.append(pts[-1])
            pts = out
        return pts

    shoulders = smooth([P(.10, 1.06), P(.14, .78), P(.30, .635), P(.50, .605),
                        P(.70, .635), P(.86, .78), P(.90, 1.06)])
    d.polygon(shoulders, fill=HOOD_LO)
    d.line(shoulders, fill=RED, width=int(3.4 * SS), joint="curve")

    hood = smooth([P(.50, .140), P(.368, .172), P(.280, .282), P(.266, .438),
                   P(.300, .566), P(.358, .628), P(.364, .498), P(.408, .424),
                   P(.50, .396), P(.592, .424), P(.636, .498), P(.642, .628),
                   P(.700, .566), P(.734, .438), P(.720, .282), P(.632, .172),
                   P(.50, .140)], iters=4)
    d.polygon(hood, fill=HOOD_HI)
    d.line(hood, fill=RED, width=int(3.6 * SS), joint="curve")

    # face cavity
    d.ellipse([S * .355, S * .225, S * .645, S * .60], fill=(9, 2, 5))

    # --- glowing visor ---
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.rounded_rectangle([S * .355, S * .378, S * .645, S * .448],
                         radius=S * .035, fill=RED + (235,))
    glow = glow.filter(ImageFilter.GaussianBlur(radius=5 * SS))
    base.alpha_composite(glow)

    d = ImageDraw.Draw(base)
    d.rounded_rectangle([S * .360, S * .382, S * .640, S * .444],
                        radius=S * .031, fill=RED_LT)
    d.rounded_rectangle([S * .388, S * .396, S * .470, S * .430],
                        radius=S * .017, fill=WHITE)
    d.rounded_rectangle([S * .530, S * .396, S * .612, S * .430],
                        radius=S * .017, fill=WHITE)

    # --- code brackets on the chest ---
    f = font(int(S * .135))
    txt = "</>"
    bb = d.textbbox((0, 0), txt, font=f)
    d.text((cx - (bb[2] - bb[0]) / 2 - bb[0], S * .745 - bb[1]), txt,
           font=f, fill=RED_LT)

    # --- binary flecks ---
    fb = font(int(S * .052))
    for tx, ty, s in ((.085, .285, "1011"), (.790, .345, "0110"),
                      (.070, .585, "0101"), (.800, .620, "1001")):
        d.text((S * tx, S * ty), s, font=fb, fill=(255, 36, 64, 190))

    # clip everything back to the badge circle so nothing pokes out
    clip = Image.new("L", (S, S), 0)
    ImageDraw.Draw(clip).ellipse([0, 0, S - 1, S - 1], fill=255)
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(base, (0, 0), clip)
    return out


def main():
    master = build()
    out512 = master.resize((512, 512), Image.LANCZOS)
    master_path = os.path.join(HERE, "ic_launcher_512.png")
    out512.save(master_path)
    print(f"master  {master_path}  ({os.path.getsize(master_path):,} bytes)")

    for folder, px in DENSITIES:
        dest = os.path.join(RES, folder)
        os.makedirs(dest, exist_ok=True)
        img = master.resize((px, px), Image.LANCZOS)
        for name in ("ic_launcher.png", "ic_launcher_round.png"):
            p = os.path.join(dest, name)
            img.save(p)
        print(f"  {folder:<18} {px:>3}px  ic_launcher.png + ic_launcher_round.png")

    print("\nlauncher icons written")


main()
