# -*- coding: utf-8 -*-
from pathlib import Path

content = """export type CaseItem = {
  id: string;
  title: string;
  category: string;
  productSlug?: string;
  image: string;
  summary: string;
  highlights: string[];
};

export const cases: CaseItem[] = [
  {
    id: 'mid-autumn-01',
    title: '朱砂圆罐·月满中秋礼盒',
    category: '中秋礼盒',
    productSlug: 'mid-autumn',
    image: '/images/cases/mid-autumn-terracotta-round.webp',
    summary: '圆罐造型与朱砂暖色，营造团圆礼赠的仪式感。',
    highlights: ['异形结构', '暖色特种纸', '节令礼赠'],
  },
  {
    id: 'mid-autumn-02',
    title: '紫绒银辉·六角中秋礼盒',
    category: '中秋礼盒',
    productSlug: 'mid-autumn',
    image: '/images/cases/mid-autumn-purple-velvet-hex.webp',
    summary: '六角造型搭配紫绒质感，银辉点缀提升高级感。',
    highlights: ['六角异形', '绒面裱糊', '烫银装饰'],
  },
  {
    id: 'mid-autumn-03',
    title: 'Lunar Archive·皮质书型中秋礼盒',
    category: '中秋礼盒',
    productSlug: 'mid-autumn',
    image: '/images/cases/mid-autumn-lunar-archive-book.webp',
    summary: '书型开合与皮质触感，适合品牌联名中秋礼盒。',
    highlights: ['书型翻盖', '皮质面料', '品牌联名感'],
  },
  {
    id: 'dragon-boat-01',
    title: '织纹绿意·端午粽礼盒',
    category: '端午礼盒',
    productSlug: 'dragon-boat',
    image: '/images/cases/dragon-boat-forest-green-zongzi.webp',
    summary: '森绿织纹与粽礼内托，清新而不失礼赠分量。',
    highlights: ['织纹工艺', '粽品内托', '节令公版'],
  },
  {
    id: 'dragon-boat-02',
    title: '山水龙舟·压纹端午礼盒',
    category: '端午礼盒',
    productSlug: 'dragon-boat',
    image: '/images/cases/dragon-boat-landscape-embossed.webp',
    summary: '山水压纹呈现端午意境，适合企业团购礼盒。',
    highlights: ['压纹工艺', '国风画面', '企业礼赠'],
  },
  {
    id: 'dragon-boat-03',
    title: '祥龙红金·端午至尊礼盒',
    category: '端午礼盒',
    productSlug: 'dragon-boat',
    image: '/images/cases/dragon-boat-red-gold-satin.webp',
    summary: '红金配色与缎面质感，突出端午至尊礼遇。',
    highlights: ['红金烫印', '缎面触感', '高端礼遇'],
  },
  {
    id: 'cosmetics-01',
    title: 'LUMIÈRE·雾粉肩盒面霜礼盒',
    category: '化妆品礼盒',
    productSlug: 'cosmetics',
    image: '/images/cases/cosmetics-lumiere-pink-shoulder.webp',
    summary: '雾粉肩盒造型，轻柔衬托护肤面霜的开盒体验。',
    highlights: ['肩盒结构', '雾面质感', '护肤套装'],
  },
  {
    id: 'cosmetics-02',
    title: 'LUMIÈRE BEAUTÉ·双层绒感美妆盒',
    category: '化妆品礼盒',
    productSlug: 'cosmetics',
    image: '/images/cases/cosmetics-lumiere-double-drawer.webp',
    summary: '双层抽屉分层收纳，绒感内饰提升美妆仪式感。',
    highlights: ['双层抽屉', '绒感内饰', '分层收纳'],
  },
  {
    id: 'cosmetics-03',
    title: '玫瑰金镂空·三角美妆礼盒',
    category: '化妆品礼盒',
    productSlug: 'cosmetics',
    image: '/images/cases/cosmetics-rose-gold-triangle.webp',
    summary: '三角异形与玫瑰金镂空，适合限定美妆礼盒。',
    highlights: ['三角异形', '玫瑰金', '镂空窗口'],
  },
  {
    id: 'health-01',
    title: '墨绿金纹·滋补茶礼盒',
    category: '保健品礼盒',
    productSlug: 'health',
    image: '/images/cases/health-tea-green-gold-drawer.webp',
    summary: '墨绿金纹抽屉盒，传递滋补品的稳重与信任感。',
    highlights: ['抽屉结构', '墨绿金纹', '滋补礼赠'],
  },
  {
    id: 'health-02',
    title: '植萃鼠尾草·圆筒精华礼盒',
    category: '保健品礼盒',
    productSlug: 'health',
    image: '/images/cases/health-botanical-sage-tube.webp',
    summary: '植萃色调与圆筒结构，适合精华与健康产品套装。',
    highlights: ['圆筒结构', '植萃风格', '套装呈现'],
  },
  {
    id: 'wine-01',
    title: '勃艮第红金·单支红酒礼盒',
    category: '酒类礼盒',
    productSlug: 'wine',
    image: '/images/cases/wine-burgundy-gold-single.webp',
    summary: '勃艮第红与烫金细节，单支红酒礼赠经典之选。',
    highlights: ['单支精装', '红金配色', '红酒礼赠'],
  },
  {
    id: 'wine-02',
    title: '祥云红金·双支白酒礼盒',
    category: '酒类礼盒',
    productSlug: 'wine',
    image: '/images/cases/spirits-baijiu-red-gold-double.webp',
    summary: '祥云纹样与双支对开，适合白酒商务与节庆礼盒。',
    highlights: ['双支结构', '祥云纹样', '白酒礼盒'],
  },
  {
    id: 'wine-03',
    title: '哑光黑植绒·烈酒定制礼盒',
    category: '酒类礼盒',
    productSlug: 'wine',
    image: '/images/cases/spirits-matte-black-flocked.webp',
    summary: '哑光黑与植绒内衬，突出烈酒品牌的低调奢感。',
    highlights: ['哑光黑', '植绒内衬', '烈酒定制'],
  },
  {
    id: 'coffee-food-01',
    title: 'Vintage 书型·精品咖啡礼盒',
    category: '咖啡/食品礼盒',
    productSlug: 'coffee-food',
    image: '/images/cases/coffee-vintage-book-style.webp',
    summary: '复古书型开合，适合精品咖啡豆与器具套装。',
    highlights: ['书型盒', '复古调性', '咖啡套装'],
  },
  {
    id: 'coffee-food-02',
    title: '黑金几何·咖啡抽屉礼盒',
    category: '咖啡/食品礼盒',
    productSlug: 'coffee-food',
    image: '/images/cases/coffee-black-gold-drawer.webp',
    summary: '黑金几何抽屉结构，强化咖啡品牌的现代感。',
    highlights: ['抽屉盒', '黑金几何', '现代品牌感'],
  },
  {
    id: 'coffee-food-03',
    title: 'Chocolatier·墨绿金抽巧克力礼盒',
    category: '咖啡/食品礼盒',
    productSlug: 'coffee-food',
    image: '/images/cases/chocolate-forest-green-drawer.webp',
    summary: '墨绿金抽盒呈现巧克力匠心，适合节日礼赠。',
    highlights: ['抽拉结构', '墨绿烫金', '巧克力礼盒'],
  },
  {
    id: 'premium-01',
    title: '雾绿亚麻·珠宝开窗精品盒',
    category: '精品定制',
    image: '/images/cases/premium-sage-linen-jewelry.webp',
    summary: '雾绿亚麻与开窗设计，展示珠宝首饰的精致细节。',
    highlights: ['开窗结构', '亚麻裱糊', '珠宝定制'],
  },
];

export function getCaseById(id: string) {
  return cases.find((c) => c.id === id);
}

export function getCasesByCategory(category: string) {
  return cases.filter((c) => c.category === category);
}

export function getCasesByProductSlug(slug: string) {
  return cases.filter((c) => c.productSlug === slug);
}
"""

out = Path(__file__).resolve().parents[1] / "src" / "data" / "cases.ts"
out.write_text(content, encoding="utf-8")
text = out.read_text(encoding="utf-8")
assert "朱砂圆罐" in text
print(f"Wrote {out} OK")
