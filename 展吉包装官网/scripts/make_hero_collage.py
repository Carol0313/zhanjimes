# -*- coding: utf-8 -*-
"""Compose a closed-box hero collage for the homepage."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "public" / "images" / "catalog"
OUT = ROOT / "public" / "images" / "hero-collage.webp"

# Closed boxes only — varied colors/shapes
SLOTS = [
    # (filename, x, y, w, h) on 1200x1500 canvas
    ("Double_door_red_gold_box_016.webp", 70, 80, 620, 820),
    ("Gift_blue_mandala_box_003.webp", 620, 60, 520, 520),
    ("Cosmetics_clover_rigid_box_002.webp", 680, 520, 460, 460),
    ("Jewelry_teal_latch_box_009.webp", 40, 820, 420, 560),
    ("Spirits_double_bottle_box_001.webp", 420, 900, 380, 500),
    ("Luxury_black_gold_drawer_box_007.webp", 760, 980, 380, 420),
]


def fit_cover(im: Image.Image, tw: int, th: int) -> Image.Image:
    im = im.convert("RGB")
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(sw * scale), int(sh * scale)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return im.crop((left, top, left + tw, top + th))


def rounded(im: Image.Image, radius: int = 18) -> Image.Image:
    im = im.convert("RGBA")
    mask = Image.new("L", im.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, im.size[0], im.size[1]), radius=radius, fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0))
    out.putalpha(mask)
    return out


def main() -> None:
    W, H = 1200, 1500
    # Warm cream → soft gray studio backdrop
    canvas = Image.new("RGB", (W, H), (250, 248, 244))
    draw = ImageDraw.Draw(canvas)
    for y in range(H):
        t = y / H
        r = int(250 - 18 * t)
        g = int(248 - 22 * t)
        b = int(244 - 28 * t)
        draw.line([(0, y), (W, y)], fill=(r, g, b))

    # Soft gold glow
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((400, 200, 1100, 1000), fill=(201, 169, 110, 40))
    glow = glow.filter(ImageFilter.GaussianBlur(60))
    canvas = Image.alpha_composite(canvas.convert("RGBA"), glow).convert("RGB")
    base = canvas.convert("RGBA")

    for name, x, y, w, h in SLOTS:
        path = CATALOG / name
        if not path.exists():
            print("skip missing", name)
            continue
        tile = fit_cover(Image.open(path), w, h)
        tile = rounded(tile, radius=20)
        # Drop shadow
        shadow = Image.new("RGBA", (w + 40, h + 40), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle((12, 16, w + 12, h + 16), radius=20, fill=(30, 58, 95, 55))
        shadow = shadow.filter(ImageFilter.GaussianBlur(14))
        base.paste(shadow, (x - 12, y - 8), shadow)
        base.paste(tile, (x, y), tile)
        print("placed", name)

    result = base.convert("RGB")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    result.save(OUT, "WEBP", quality=85, method=6)
    # also png preview optional
    print("wrote", OUT, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
