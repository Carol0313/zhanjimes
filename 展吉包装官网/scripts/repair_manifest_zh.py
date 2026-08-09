# -*- coding: utf-8 -*-
"""Repair Chinese fields in catalog_manifest.json using unicode escapes."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
path = ROOT / "scripts" / "catalog_manifest.json"
man = json.loads(path.read_text(encoding="utf-8"))

# index -> (title, category, productSlug)
META = {
    1: ("\u6a58\u91d1\u53cc\u652f\u70c8\u9152\u793c\u76d2", "\u9152\u7c7b\u793c\u76d2", "wine"),
    2: ("\u56db\u53f6\u8349\u5316\u5986\u54c1\u793c\u76d2", "\u5316\u5986\u54c1\u793c\u76d2", "cosmetics"),
    3: ("\u84dd\u91d1\u66fc\u9640\u7f57\u7cbe\u54c1\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "health"),
    4: ("\u6728\u7eb9\u516d\u7f50\u8336\u793c\u76d2", "\u4fdd\u5065\u54c1\u793c\u76d2", "health"),
    5: ("\u7ea2\u91d1\u5fbd\u6807\u5316\u5986\u54c1\u793c\u76d2", "\u5316\u5986\u54c1\u793c\u76d2", "cosmetics"),
    6: ("\u7edd\u7f1d\u7ea2\u5fc3\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "cosmetics"),
    7: ("\u9ed1\u91d1\u591a\u5c42\u62bd\u5c49\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "cosmetics"),
    8: ("\u54d1\u5149\u9ed1\u5706\u5f62\u5185\u6258\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "health"),
    9: ("\u9752\u7eff\u91d1\u6263\u9996\u9970\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "cosmetics"),
    10: ("\u7ea2\u91d1\u5c71\u6c34\u70c8\u9152\u793c\u76d2", "\u9152\u7c7b\u793c\u76d2", "wine"),
    11: ("\u7965\u9f99\u7ea2\u91d1\u5706\u5f62\u793c\u76d2", "\u4e2d\u79cb\u793c\u76d2", "mid-autumn"),
    12: ("\u84dd\u91d1\u8fb9\u6846\u9996\u9970\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "cosmetics"),
    13: ("\u9ed1\u91d1\u8336\u5668\u5957\u88c5\u793c\u76d2", "\u4fdd\u5065\u54c1\u793c\u76d2", "health"),
    14: ("\u85cf\u9752\u91d1\u6846\u7cbe\u54c1\u793c\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "coffee-food"),
    15: ("\u4f20\u7edf\u7ea2\u91d1\u7ffb\u76d6\u793c\u76d2", "\u4e2d\u79cb\u793c\u76d2", "mid-autumn"),
    16: ("\u7ea2\u91d1\u53cc\u5f00\u95e8\u793c\u76d2", "\u4e2d\u79cb\u793c\u76d2", "mid-autumn"),
    17: ("\u62f1\u5f62\u7ea2\u91d1\u793c\u76d2", "\u7aef\u5348\u793c\u76d2", "dragon-boat"),
    18: ("\u9999\u69df\u91d1\u5355\u652f\u9152\u76d2", "\u9152\u7c7b\u793c\u76d2", "wine"),
    19: ("\u7ea2\u6728\u4e09\u683c\u6728\u76d2", "\u7cbe\u54c1\u5b9a\u5236", "health"),
    20: ("\u9ed1\u7ea2\u7231\u5fc3\u5316\u5986\u54c1\u793c\u76d2", "\u5316\u5986\u54c1\u793c\u76d2", "cosmetics"),
    21: ("\u7ea2\u8272\u516d\u683c\u793c\u54c1\u76d2", "\u5496\u5561/\u98df\u54c1\u793c\u76d2", "coffee-food"),
}

HIGHLIGHTS = ["\u5b9e\u62cd\u6210\u54c1", "\u5f00\u5408\u7ed3\u6784", "\u7cbe\u54c1\u88cf\u7cca"]

for item in man:
    title, category, slug = META[item["index"]]
    item["title"] = title
    item["category"] = category
    item["productSlug"] = slug
    item["summary"] = f"{title}\uff0c\u7cbe\u54c1\u7070\u677f\u88cf\u7cca\u5de5\u827a\uff0c\u5b9e\u62cd\u5c55\u793a\u76d2\u578b\u4e0e\u5f00\u76d2\u7ed3\u6784\u3002"
    item["highlights"] = HIGHLIGHTS

path.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
print("repaired", man[0]["title"])
