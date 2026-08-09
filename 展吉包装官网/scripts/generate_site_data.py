# -*- coding: utf-8 -*-
"""Generate src/data/cases.ts and products.ts from catalog_manifest.json"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAN = json.loads((ROOT / "scripts" / "catalog_manifest.json").read_text(encoding="utf-8"))

PRODUCT_META = {
    "mid-autumn": {
        "title": "\u4e2d\u79cb\u5b9a\u5236\u793c\u76d2",
        "shortTitle": "\u4e2d\u79cb\u793c\u76d2",
        "desc": "\u6708\u997c\u4e0e\u8282\u5e86\u793c\u8d60\u4e13\u5c5e\u5305\u88c5\uff0c\u56fd\u98ce\u7f8e\u5b66\u4e0e\u73b0\u4ee3\u5de5\u827a\u878d\u5408",
        "longDesc": "\u9762\u5411\u54c1\u724c\u65b9\u4e0e\u793c\u54c1\u516c\u53f8\u7684\u4e2d\u79cb\u5b9a\u5236\u793c\u76d2\u65b9\u6848\u3002\u4ee5\u9ad8\u5bc6\u5ea6\u7070\u677f\u4e3a\u9aa8\u67b6\u3001\u7cbe\u88c5\u88cf\u7cca\u6210\u578b\uff0c\u53ef\u505a\u5929\u5730\u76d6\u3001\u4e66\u578b\u7ffb\u76d6\u3001\u62bd\u5c49\u4e0e\u5f02\u5f62\u7ed3\u6784\uff0c\u642d\u914d\u70eb\u91d1\u3001\u51fb\u51f8\u7b49\u5de5\u827a\u3002",
        "tags": ["\u5929\u5730\u76d6", "\u53cc\u5f00\u95e8", "\u7ffb\u76d6\u76d2"],
        "features": ["\u8282\u4ee4\u516c\u7248\u4e0e\u4e13\u5c5e\u5b9a\u5236\u53cc\u8f68", "\u53ef\u914d\u5957\u5185\u6258\u4e0e\u5206\u9694", "\u652f\u6301\u5c0f\u6279\u91cf\u6253\u6837\u4e0e\u65fa\u5b63\u6392\u4ea7"],
        "structures": ["\u5929\u5730\u76d6\u76d2", "\u7ffb\u76d6\u4e66\u578b\u76d2", "\u53cc\u5f00\u95e8\u76d2"],
        "crafts": ["\u70eb\u91d1/\u70eb\u94f6", "\u5c40\u90e8UV", "\u51fb\u51f8/\u538b\u7eb9", "\u7279\u79cd\u7eb8\u88cf\u7cca"],
    },
    "dragon-boat": {
        "title": "\u7aef\u5348\u5b9a\u5236\u793c\u76d2",
        "shortTitle": "\u7aef\u5348\u793c\u76d2",
        "desc": "\u7cbd\u793c\u4e0e\u8282\u4ee4\u5b9a\u5236\uff0c\u7cbe\u54c1\u7070\u677f\u88cf\u7cca\uff0c\u975e\u74e6\u695e\u66f4\u6709\u8d28\u611f",
        "longDesc": "\u7aef\u5348\u793c\u76d2\u5f3a\u8c03\u8282\u65e5\u6c1b\u56f4\u4e0e\u4ea7\u54c1\u4fdd\u62a4\u3002\u91c7\u7528\u7cbe\u54c1\u7070\u677f\u88cf\u7cca\u5de5\u827a\uff0c\u76d2\u578b\u633a\u62ec\u3001\u624b\u611f\u7ec6\u817b\uff0c\u9002\u5408\u54c1\u724c\u8282\u4ee4\u793c\u76d2\u4e0e\u4f01\u4e1a\u56e2\u8d2d\u3002",
        "tags": ["\u62f1\u5f62\u7ed3\u6784", "\u8282\u4ee4\u793c\u8d60", "\u7ea2\u91d1\u56fd\u98ce"],
        "features": ["\u975e\u74e6\u695e\u7cbe\u54c1\u8def\u7ebf", "\u5185\u886c\u53ef\u5b9a\u5236", "\u516c\u7248\u4e0e\u4e13\u5c5e\u8bbe\u8ba1\u5747\u53ef"],
        "structures": ["\u62f1\u5f62\u76d2", "\u5929\u5730\u76d6", "\u5206\u5c42\u5185\u6258"],
        "crafts": ["\u70eb\u91d1", "\u538b\u7eb9", "\u8986\u819c", "\u7279\u79cd\u7eb8\u88cf\u7cca"],
    },
    "cosmetics": {
        "title": "\u5316\u5986\u54c1\u793c\u76d2",
        "shortTitle": "\u5316\u5986\u54c1\u793c\u76d2",
        "desc": "\u62a4\u80a4\u7f8e\u5986\u5957\u88c5\u5305\u88c5\uff0c\u63d0\u5347\u54c1\u724c\u9ad8\u7ea7\u611f\u4e0e\u5f00\u76d2\u4eea\u5f0f",
        "longDesc": "\u5316\u5986\u54c1\u793c\u76d2\u6ce8\u91cd\u5f00\u76d2\u4f53\u9a8c\u4e0e\u54c1\u724c\u8c03\u6027\u3002\u5e38\u89c1\u78c1\u5438\u7ffb\u76d6\u3001\u5f02\u5f62\u7ed3\u6784\u3001\u62bd\u5c49\u7b49\uff0c\u5185\u6258\u53ef\u6309\u74f6\u7f50\u9020\u578b\u5b9a\u5236\u3002",
        "tags": ["\u5f02\u5f62\u76d2", "\u5185\u886c\u5b9a\u5236", "\u5f00\u76d2\u4eea\u5f0f"],
        "features": ["\u74f6\u7f50\u5b9a\u4f4d\u5185\u6258", "\u78c1\u5438/\u4e1d\u5e26\u5f00\u5408", "\u9002\u5408\u5957\u88c5\u4e0e\u8282\u65e5\u9650\u5b9a"],
        "structures": ["\u5f02\u5f62\u76d2", "\u7ffb\u76d6\u76d2", "\u62bd\u5c49\u76d2"],
        "crafts": ["\u70eb\u91d1", "\u4e1d\u7ed2\u88cf\u7cca", "\u5c40\u90e8UV", "\u7279\u79cd\u7eb8"],
    },
    "health": {
        "title": "\u4fdd\u5065\u54c1\u793c\u76d2",
        "shortTitle": "\u4fdd\u5065\u54c1\u793c\u76d2",
        "desc": "\u6ecb\u8865\u4e0e\u5065\u5eb7\u4ea7\u54c1\u5305\u88c5\uff0c\u4f20\u9012\u54c1\u8d28\u4e0e\u4fe1\u4efb\u611f",
        "longDesc": "\u4fdd\u5065\u54c1\u793c\u76d2\u5f3a\u8c03\u7a33\u91cd\u4e0e\u793c\u8d60\u5c5e\u6027\u3002\u9ad8\u5bc6\u5ea6\u7070\u677f\u7cbe\u88c5\u65b9\u6848\uff0c\u53ef\u914d\u7f6e\u74f6\u6258\u3001\u7f50\u6258\u4e0e\u5957\u88c5\u4ed3\u4f4d\u3002",
        "tags": ["\u8336\u793c\u5957\u88c5", "\u9ad8\u5bc6\u5ea6\u7070\u677f", "\u793c\u8d60\u5c5e\u6027"],
        "features": ["\u627f\u6258\u7a33\u56fa", "\u53ef\u505a\u5957\u88c5\u5206\u5c42", "\u5916\u89c2\u98ce\u683c\u53ef\u5b9a\u5236"],
        "structures": ["\u5929\u5730\u76d6", "\u6728\u7eb9\u88cf\u7cca", "\u4e66\u578b\u76d2"],
        "crafts": ["\u70eb\u91d1", "\u7279\u79cd\u7eb8", "\u538b\u7eb9", "\u73af\u4fdd\u6c34\u6027\u80f6"],
    },
    "wine": {
        "title": "\u9152\u7c7b\u793c\u76d2",
        "shortTitle": "\u9152\u7c7b\u793c\u76d2",
        "desc": "\u767d\u9152\u7ea2\u9152\u70c8\u9152\u7cbe\u54c1\u793c\u76d2\uff0c\u5355\u652f\u53cc\u652f\u4e0e\u624b\u63d0\u914d\u5957",
        "longDesc": "\u9152\u7c7b\u793c\u76d2\u517c\u987e\u627f\u91cd\u3001\u4fdd\u62a4\u4e0e\u793c\u54c1\u5f62\u8c61\u3002\u63d0\u4f9b\u5355\u652f\u3001\u53cc\u652f\u7ed3\u6784\uff0c\u5185\u6258\u7a33\u56fa\u9632\u9707\u3002",
        "tags": ["\u5355\u652f\u7cbe\u88c5", "\u53cc\u652f\u88c5", "\u627f\u91cd\u7ed3\u6784"],
        "features": ["\u627f\u91cd\u7ed3\u6784\u7a33\u56fa", "\u74f6\u8eab\u5b9a\u4f4d\u9632\u9707", "\u53ef\u914d\u5957\u5916\u63d0\u888b"],
        "structures": ["\u5355\u652f\u5929\u5730\u76d6", "\u53cc\u652f\u5bf9\u5f00", "\u4e66\u578b\u9152\u76d2"],
        "crafts": ["\u70eb\u91d1", "\u690d\u7ed2\u5185\u886c", "\u538b\u7eb9", "\u5c40\u90e8UV"],
    },
    "coffee-food": {
        "title": "\u5496\u5561 / \u98df\u54c1\u793c\u76d2",
        "shortTitle": "\u5496\u5561\u98df\u54c1\u793c\u76d2",
        "desc": "\u5496\u5561\u96f6\u98df\u521b\u610f\u5305\u88c5\uff0c\u5206\u683c\u4e0e\u5f00\u7a97\u7ed3\u6784\u53ef\u9009",
        "longDesc": "\u5496\u5561\u4e0e\u98df\u54c1\u793c\u76d2\u5f3a\u8c03\u54c1\u724c\u5dee\u5f02\u5316\u3002\u5206\u683c\u5185\u6258\u3001\u62bd\u5c49\u4e0e\u521b\u610f\u7ed3\u6784\u5e38\u89c1\uff0c\u9002\u5408\u7cbe\u54c1\u98df\u54c1\u4e0e\u793c\u8d60\u3002",
        "tags": ["\u5206\u683c\u5185\u6258", "\u98df\u54c1\u793c\u8d60", "\u521b\u610f\u7ed3\u6784"],
        "features": ["\u7ed3\u6784\u521b\u610f\u7a7a\u95f4\u5927", "\u9002\u5408\u793c\u76d2\u5957\u88c5", "\u53ef\u505a\u7cfb\u5217\u5316\u89c6\u89c9"],
        "structures": ["\u5206\u683c\u5929\u5730\u76d6", "\u62bd\u5c49\u76d2", "\u91d1\u6846\u7cbe\u54c1\u76d2"],
        "crafts": ["\u70eb\u91d1", "\u8986\u819c", "\u538b\u7eb9", "\u7279\u79cd\u7eb8"],
    },
}


def ts_str(s: str) -> str:
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"


def write_cases():
    lines = [
        "export type CaseItem = {",
        "  id: string;",
        "  title: string;",
        "  category: string;",
        "  productSlug?: string;",
        "  image: string;",
        "  gallery: string[];",
        "  summary: string;",
        "  highlights: string[];",
        "};",
        "",
        "export const cases: CaseItem[] = [",
    ]
    for item in MAN:
        lines.append("  {")
        lines.append(f"    id: {ts_str(item['id'])},")
        lines.append(f"    title: {ts_str(item['title'])},")
        lines.append(f"    category: {ts_str(item['category'])},")
        lines.append(f"    productSlug: {ts_str(item['productSlug'])},")
        lines.append(f"    image: {ts_str(item['image'])},")
        lines.append(f"    gallery: [{ts_str(item['closed'])}, {ts_str(item['open'])}],")
        lines.append(f"    summary: {ts_str(item['summary'])},")
        hs = ", ".join(ts_str(h) for h in item["highlights"])
        lines.append(f"    highlights: [{hs}],")
        lines.append("  },")
    lines += [
        "];",
        "",
        "export function getCaseById(id: string) {",
        "  return cases.find((c) => c.id === id);",
        "}",
        "",
        "export function getCasesByCategory(category: string) {",
        "  return cases.filter((c) => c.category === category);",
        "}",
        "",
        "export function getCasesByProductSlug(slug: string) {",
        "  return cases.filter((c) => c.productSlug === slug);",
        "}",
        "",
    ]
    (ROOT / "src" / "data" / "cases.ts").write_text("\n".join(lines), encoding="utf-8")
    print("wrote cases.ts", len(MAN), MAN[0]["title"])


def write_products():
    by_slug: dict[str, list] = {}
    for item in MAN:
        by_slug.setdefault(item["productSlug"], []).append(item)

    lines = [
        "export type ProductCategory = {",
        "  slug: string;",
        "  title: string;",
        "  shortTitle: string;",
        "  desc: string;",
        "  longDesc: string;",
        "  image: string;",
        "  gallery: string[];",
        "  tags: string[];",
        "  features: string[];",
        "  structures: string[];",
        "  crafts: string[];",
        "};",
        "",
        "export const products: ProductCategory[] = [",
    ]
    for slug, meta in PRODUCT_META.items():
        items = by_slug.get(slug) or MAN[:1]
        cover = items[0]["image"]
        gallery: list[str] = []
        for it in items[:3]:
            gallery.extend(it["gallery"])
        seen: set[str] = set()
        gallery = [g for g in gallery if not (g in seen or seen.add(g))][:6]
        lines.append("  {")
        lines.append(f"    slug: {ts_str(slug)},")
        lines.append(f"    title: {ts_str(meta['title'])},")
        lines.append(f"    shortTitle: {ts_str(meta['shortTitle'])},")
        lines.append(f"    desc: {ts_str(meta['desc'])},")
        lines.append(f"    longDesc: {ts_str(meta['longDesc'])},")
        lines.append(f"    image: {ts_str(cover)},")
        g = ", ".join(ts_str(x) for x in gallery)
        lines.append(f"    gallery: [{g}],")
        lines.append(f"    tags: [{', '.join(ts_str(t) for t in meta['tags'])}],")
        lines.append(f"    features: [{', '.join(ts_str(t) for t in meta['features'])}],")
        lines.append(f"    structures: [{', '.join(ts_str(t) for t in meta['structures'])}],")
        lines.append(f"    crafts: [{', '.join(ts_str(t) for t in meta['crafts'])}],")
        lines.append("  },")
    lines += [
        "];",
        "",
        "export function getProductBySlug(slug: string) {",
        "  return products.find((p) => p.slug === slug);",
        "}",
        "",
    ]
    (ROOT / "src" / "data" / "products.ts").write_text("\n".join(lines), encoding="utf-8")
    print("wrote products.ts")


if __name__ == "__main__":
    write_cases()
    write_products()
