# -*- coding: utf-8 -*-
from pathlib import Path
import json
from PIL import Image

root = Path(__file__).resolve().parents[1]
src = root / "100EOSR6"
man = json.loads((root / "scripts" / "catalog_manifest.json").read_text(encoding="utf-8"))

for item in man:
    for key, suffix in [("srcClosed", ""), ("srcOpen", "_open")]:
        old_name = item[key]
        old = src / old_name
        if not old.exists():
            stem8 = old_name.split(".")[0][:8].upper()
            cands = [
                p
                for p in src.iterdir()
                if p.is_file() and stem8 in p.name.upper() and p.suffix.lower() in {".jpg", ".jpeg"}
            ]
            old = cands[0] if cands else None
        if not old or not Path(old).exists():
            print("skip missing", old_name)
            continue
        old = Path(old)
        num = item["index"]
        new_name = f"{item['slug']}_{num:03d}{suffix}.jpg"
        dest = src / new_name
        im = Image.open(old).convert("RGB")
        w, h = im.size
        max_edge, q = 1600, 82
        while True:
            scale = min(1.0, max_edge / max(w, h))
            out = (
                im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
                if scale < 1
                else im
            )
            out.save(dest, "JPEG", quality=q, optimize=True)
            if dest.stat().st_size <= 300 * 1024 or q <= 50:
                break
            q -= 8
            if q < 55:
                max_edge = int(max_edge * 0.85)
        if old.resolve() != dest.resolve() and old.exists():
            old.unlink()
        print("renamed", new_name, dest.stat().st_size // 1024, "KB")

left = [p.name for p in src.iterdir() if p.is_file() and p.name.upper().startswith("OF0A")]
print("leftover OF0A", left)
print("files", [p.name for p in sorted(src.iterdir()) if p.is_file()][:10], "...", len([p for p in src.iterdir() if p.is_file()]))
