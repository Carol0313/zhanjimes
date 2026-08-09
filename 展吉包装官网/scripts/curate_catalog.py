# -*- coding: utf-8 -*-
"""Curate OF0A product photos: pick closed+open, SEO rename, compress <300KB."""
from __future__ import annotations

from pathlib import Path
from PIL import Image
import json
import shutil

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "100EOSR6"
OUT_PUBLIC = ROOT / "public" / "images" / "catalog"
OUT_SELECTED = SRC / "catalog"
ARCHIVE = SRC / "_archive_raw"
MANIFEST = ROOT / "scripts" / "catalog_manifest.json"
MAX_BYTES = 300 * 1024

# (slug_base, closed_stem, open_stem, title_zh, category_zh, product_slug)
PAIRS = [
    ("Spirits_double_bottle_box", "OF0A4074", "OF0A4075", "橙金双支烈酒礼盒", "酒类礼盒", "wine"),
    ("Cosmetics_clover_rigid_box", "OF0A4081", "OF0A4087", "四叶草化妆品礼盒", "化妆品礼盒", "cosmetics"),
    ("Gift_blue_mandala_box", "OF0A4088", "OF0A4094", "蓝金曼陀罗精品礼盒", "精品定制", "health"),
    ("Tea_woodgrain_tin_box", "OF0A4107", "OF0A4110", "木纹六罐茶礼盒", "保健品礼盒", "health"),
    ("Cosmetics_red_logo_box", "OF0A4113", "OF0A4114", "红金徽标化妆品礼盒", "化妆品礼盒", "cosmetics"),
    ("Heart_red_quilted_box", "OF0A4116", "OF0A4123", "绗缝红心礼盒", "精品定制", "cosmetics"),
    ("Luxury_black_gold_drawer_box", "OF0A4131", "OF0A4133", "黑金多层抽屉礼盒", "精品定制", "cosmetics"),
    ("Watch_black_round_insert_box", "OF0A4166", "OF0A4170", "哑光黑圆形内托礼盒", "精品定制", "health"),
    ("Jewelry_teal_latch_box", "OF0A4173", "OF0A4178", "青绿金扣首饰礼盒", "精品定制", "cosmetics"),
    ("Spirits_red_landscape_box", "OF0A4182", "OF0A4188", "红金山水烈酒礼盒", "酒类礼盒", "wine"),
    ("Tea_red_dragon_medal_box", "OF0A4192", "OF0A4197", "祥龙红金圆形礼盒", "中秋礼盒", "mid-autumn"),
    ("Jewelry_blue_gold_frame_box", "OF0A4199", "OF0A4204", "蓝金边框首饰礼盒", "精品定制", "cosmetics"),
    ("Tea_black_calligraphy_set_box", "OF0A4207", "OF0A4210", "黑金茶器套装礼盒", "保健品礼盒", "health"),
    ("Gift_navy_gold_frame_box", "OF0A4217", "OF0A4220", "藏青金框精品礼盒", "精品定制", "coffee-food"),
    ("Traditional_red_flip_box", "OF0A4222", "OF0A4226", "传统红金翻盖礼盒", "中秋礼盒", "mid-autumn"),
    ("Double_door_red_gold_box", "OF0A4248", "OF0A4252", "红金双开门礼盒", "中秋礼盒", "mid-autumn"),
    ("Arched_red_happiness_box", "OF0A4254", "OF0A4259", "拱形红金礼盒", "端午礼盒", "dragon-boat"),
    ("Wine_tan_gold_bottle_box", "OF0A4269", "OF0A4271", "香槟金单支酒盒", "酒类礼盒", "wine"),
    ("Wooden_mahogany_watch_box", "OF0A4293", "OF0A4297", "红木三格木盒", "精品定制", "health"),
    ("Cosmetics_black_red_heart_box", "OF0A4313", "OF0A4314", "黑红爱心化妆品礼盒", "化妆品礼盒", "cosmetics"),
    ("Red_compartment_gift_box", "OF0A4098", "OF0A4102", "红色六格礼品盒", "咖啡/食品礼盒", "coffee-food"),
]

def find_file(stem: str) -> Path | None:
    for p in SRC.iterdir():
        if not p.is_file():
            continue
        name = p.name
        if name.upper().startswith(stem.upper()) and p.suffix.lower() in {".jpg", ".jpeg", ".png"}:
            # exact stem match preferred (ignore " - xxx" suffix variants if base matches)
            base = name.split(".")[0]
            if base.upper() == stem.upper() or base.upper().startswith(stem.upper() + " "):
                return p
    return None


def compress_under(src: Path, dest: Path, max_bytes: int = MAX_BYTES) -> int:
    dest.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert("RGB")
    # start with reasonable max edge
    w, h = im.size
    max_edge = 1600
    quality = 82
    best = None
    for _ in range(12):
        scale = min(1.0, max_edge / max(w, h))
        out = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS) if scale < 1 else im
        tmp = dest.with_suffix(".tmp.webp")
        out.save(tmp, "WEBP", quality=quality, method=6)
        size = tmp.stat().st_size
        best = (tmp, size, quality, max_edge)
        if size <= max_bytes:
            break
        if quality > 55:
            quality -= 7
        else:
            max_edge = int(max_edge * 0.85)
    assert best
    tmp, size, _, _ = best
    tmp.replace(dest)
    return size


def main():
    OUT_PUBLIC.mkdir(parents=True, exist_ok=True)
    OUT_SELECTED.mkdir(parents=True, exist_ok=True)

    keep_sources: set[Path] = set()
    catalog = []
    idx = 1
    for slug, closed_stem, open_stem, title_zh, category_zh, product_slug in PAIRS:
        closed_src = find_file(closed_stem)
        open_src = find_file(open_stem)
        if not closed_src or not open_src:
            print(f"MISSING {slug}: closed={closed_src} open={open_src}")
            continue
        keep_sources.add(closed_src.resolve())
        keep_sources.add(open_src.resolve())

        closed_name = f"{slug}_{idx:03d}_closed.webp"
        open_name = f"{slug}_{idx:03d}_open.webp"
        # Also SEO style without state for primary: Chocolate_rigid_box_001 style
        closed_seo = f"{slug}_{idx:03d}.webp"
        open_seo = f"{slug}_{idx:03d}b.webp"

        # Prefer purpose_number for closed as primary, open as _open
        closed_file = f"{slug}_{idx:03d}.webp"
        open_file = f"{slug}_{idx:03d}_open.webp"

        for label, src, fname in (("closed", closed_src, closed_file), ("open", open_src, open_file)):
            pub = OUT_PUBLIC / fname
            sel = OUT_SELECTED / fname
            size = compress_under(src, pub)
            shutil.copy2(pub, sel)
            print(f"OK {fname} {size//1024}KB <- {src.name}")

        catalog.append({
            "id": f"box-{idx:03d}",
            "slug": slug,
            "index": idx,
            "title": title_zh,
            "category": category_zh,
            "productSlug": product_slug,
            "closed": f"/images/catalog/{closed_file}",
            "open": f"/images/catalog/{open_file}",
            "image": f"/images/catalog/{closed_file}",
            "gallery": [
                f"/images/catalog/{closed_file}",
                f"/images/catalog/{open_file}",
            ],
            "summary": f"{title_zh}，精品灰板裱糊工艺，实拍展示盒型与开盒结构。",
            "highlights": ["实拍成品", "开合结构", "精品裱糊"],
            "srcClosed": closed_src.name,
            "srcOpen": open_src.name,
        })
        idx += 1

    MANIFEST.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"catalog items: {len(catalog)}")

    # Archive non-kept images from 100EOSR6 root (not recursive into catalog/archive)
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    moved = 0
    for p in list(SRC.iterdir()):
        if not p.is_file():
            continue
        if p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        if p.resolve() in keep_sources:
            continue
        dest = ARCHIVE / p.name
        # avoid overwrite
        if dest.exists():
            dest = ARCHIVE / f"{p.stem}__{moved}{p.suffix}"
        shutil.move(str(p), str(dest))
        moved += 1
    print(f"archived non-selected: {moved}")

    # Also copy logo stays in public; write a tiny index for site data generation
    print("done")


if __name__ == "__main__":
    main()
