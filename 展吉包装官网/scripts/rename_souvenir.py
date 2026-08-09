# -*- coding: utf-8 -*-
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "src"
replacements = [
    ("productSlug: 'mid-autumn'", "productSlug: 'souvenir'"),
    ("category: '中秋礼盒'", "category: '纪念品礼盒'"),
    ("'中秋礼盒', '端午礼盒'", "'纪念品礼盒', '端午礼盒'"),
    ('<option value="中秋礼盒">中秋礼盒</option>', '<option value="纪念品礼盒">纪念品礼盒</option>'),
    ("覆盖中秋、端午、化妆品、保健品、酒类与咖啡食品等礼盒定制。", "覆盖纪念品、端午、化妆品、保健品、酒类与咖啡食品等礼盒定制。"),
    ("中秋 · 端午 · 化妆品 · 保健品定制", "纪念品 · 端午 · 化妆品 · 保健品定制"),
    ("主营中秋礼盒、端午礼盒", "主营纪念品礼盒、端午礼盒"),
    ("中秋端午礼盒、化妆品与保健品包装", "纪念品与节令礼盒、化妆品与保健品包装"),
]
for f in root.rglob("*"):
    if f.suffix not in {".ts", ".tsx"}:
        continue
    t = f.read_text(encoding="utf-8")
    orig = t
    for a, b in replacements:
        t = t.replace(a, b)
    if t != orig:
        f.write_text(t, encoding="utf-8")
        print("updated", f.relative_to(root))

sm = Path(__file__).resolve().parents[1] / "public" / "sitemap.xml"
if sm.exists():
    t = sm.read_text(encoding="utf-8").replace("/products/mid-autumn", "/products/souvenir")
    sm.write_text(t, encoding="utf-8")
    print("sitemap ok")
