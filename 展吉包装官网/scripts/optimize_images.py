"""Compress site images to WebP and generate favicon assets."""
from __future__ import annotations

import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "public" / "images"
PUBLIC = ROOT / "public"

# Max edge length for content images (hero/product/case)
MAX_EDGE = 1600
WEBP_QUALITY = 78
LOGO_MAX = 512
FAVICON_SIZES = (16, 32, 48)


def convert_to_webp(src: Path, dest: Path, max_edge: int = MAX_EDGE, quality: int = WEBP_QUALITY) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as im:
        im = im.convert("RGBA") if im.mode in ("P", "RGBA", "LA") else im.convert("RGB")
        w, h = im.size
        scale = min(1.0, max_edge / max(w, h))
        if scale < 1.0:
            im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
        if im.mode == "RGBA":
            # Prefer RGB for photo content unless transparency needed (logo)
            background = Image.new("RGB", im.size, (255, 255, 255))
            background.paste(im, mask=im.split()[-1])
            im = background
        im.save(dest, "WEBP", quality=quality, method=6)


def main() -> None:
    # Convert all raster images under public/images (except already-webp)
    for src in IMAGES.rglob("*"):
        if not src.is_file():
            continue
        if src.suffix.lower() not in {".png", ".jpg", ".jpeg"}:
            continue
        # Skip originals that live only as source for factory copies later
        dest = src.with_suffix(".webp")
        if dest.exists() and dest.stat().st_mtime >= src.stat().st_mtime:
            print(f"skip {dest.relative_to(ROOT)}")
            continue
        convert_to_webp(src, dest)
        print(f"ok   {dest.relative_to(ROOT)} ({dest.stat().st_size // 1024} KB)")

    # Populate factory gallery from production/craftsmanship shots (no dedicated factory photos yet)
    factory_dir = IMAGES / "factory"
    factory_dir.mkdir(parents=True, exist_ok=True)
    factory_sources = [
        (IMAGES / "craftsmanship" / "05_production_process.jpg", "workshop-line.webp"),
        (IMAGES / "craftsmanship" / "04_craftsmanship.jpg", "handcraft-detail.webp"),
        (IMAGES / "craftsmanship" / "02_grayboard_material.jpg", "grayboard-stock.webp"),
        (IMAGES / "craftsmanship" / "03_premium_materials_showcase.jpg", "materials-showcase.webp"),
    ]
    for src, name in factory_sources:
        dest = factory_dir / name
        if src.exists():
            convert_to_webp(src, dest, max_edge=1400, quality=76)
            print(f"factory {dest.relative_to(ROOT)}")

    # Favicon + apple-touch from logo
    logo = IMAGES / "logo.png"
    if logo.exists():
        with Image.open(logo) as im:
            im = im.convert("RGBA")
            # Crop to content bounding box for a tighter icon
            bbox = im.getbbox()
            if bbox:
                im = im.crop(bbox)
            # Square canvas
            side = max(im.size)
            canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
            ox = (side - im.size[0]) // 2
            oy = (side - im.size[1]) // 2
            canvas.paste(im, (ox, oy), im)

            ico_images = []
            for size in FAVICON_SIZES:
                ico_images.append(canvas.resize((size, size), Image.Resampling.LANCZOS))
            ico_path = PUBLIC / "favicon.ico"
            ico_images[0].save(
                ico_path,
                format="ICO",
                sizes=[(s, s) for s in FAVICON_SIZES],
                append_images=ico_images[1:],
            )
            print(f"ok   favicon.ico")

            apple = canvas.resize((180, 180), Image.Resampling.LANCZOS)
            apple_path = PUBLIC / "apple-touch-icon.png"
            apple.save(apple_path, "PNG", optimize=True)
            print(f"ok   apple-touch-icon.png")

            # Compact logo webp for navbar
            logo_webp = IMAGES / "logo.webp"
            logo_rgb = canvas.copy()
            # Keep transparency in webp for logo
            max_logo = LOGO_MAX
            w, h = logo_rgb.size
            scale = min(1.0, max_logo / max(w, h))
            if scale < 1.0:
                logo_rgb = logo_rgb.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
            logo_rgb.save(logo_webp, "WEBP", quality=85, method=6)
            print(f"ok   images/logo.webp ({logo_webp.stat().st_size // 1024} KB)")

    # OG share image from hero product shot
    og_src = IMAGES / "products" / "drawer_box_collection.png"
    if og_src.exists():
        og_dest = PUBLIC / "og-image.webp"
        convert_to_webp(og_src, og_dest, max_edge=1200, quality=80)
        print(f"ok   og-image.webp")


if __name__ == "__main__":
    main()
