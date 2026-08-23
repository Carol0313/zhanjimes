# -*- coding: utf-8 -*-
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
cases = (root / "src" / "data" / "cases.ts").read_text(encoding="utf-8")
products = (root / "src" / "data" / "products.ts").read_text(encoding="utf-8")
ids = re.findall(r"id: '(box-\d+)'", cases)
slugs = re.findall(r"slug: '(souvenir|mid-autumn|dragon-boat|cosmetics|health|wine|coffee-food)'", products)
urls = (
    ["/"]
    + ["/products"]
    + [f"/products/{s}" for s in dict.fromkeys(slugs)]
    + ["/about", "/privacy", "/cases"]
    + [f"/cases/{i}" for i in ids]
)
lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
]
for u in urls:
    pri = "1.0" if u == "/" else ("0.9" if u in ("/products", "/cases") else ("0.3" if u == "/privacy" else "0.8"))
    lines += [
        "  <url>",
        f"    <loc>https://zhanjipacks.com{u}</loc>",
        f"    <priority>{pri}</priority>",
        "  </url>",
    ]
lines.append("</urlset>")
(root / "public" / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")
print("sitemap", len(urls))
