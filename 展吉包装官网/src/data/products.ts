export type ProductCategory = {
  slug: string;
  title: string;
  shortTitle: string;
  desc: string;
  longDesc: string;
  image: string;
  gallery: string[];
  tags: string[];
  features: string[];
  structures: string[];
  crafts: string[];
};

export const products: ProductCategory[] = [
  {
    slug: 'souvenir',
    title: '纪念品礼盒',
    shortTitle: '纪念品礼盒',
    desc: '文创纪念与品牌礼赠专属包装，国风美学与现代工艺融合',
    longDesc:
      '面向文创、旅游纪念与品牌礼赠的精品礼盒方案。以高密度灰板为骨架、精装裱糊成型，可做天地盖、书型翻盖、抽屉与异形结构，搭配烫金、击凸等工艺，适合纪念品、伴手礼与企业定制。',
    image: '/images/catalog/Tea_red_dragon_medal_box_011.webp',
    gallery: [
      '/images/catalog/Tea_red_dragon_medal_box_011.webp',
      '/images/catalog/Tea_red_dragon_medal_box_011_open.webp',
      '/images/catalog/Traditional_red_flip_box_015.webp',
      '/images/catalog/Traditional_red_flip_box_015_open.webp',
      '/images/catalog/Double_door_red_gold_box_016.webp',
      '/images/catalog/Double_door_red_gold_box_016_open.webp',
    ],
    tags: ['天地盖', '双开门', '翻盖盒'],
    features: ['文创公版与专属定制双轨', '可配套内托与分隔', '支持小批量打样与量产'],
    structures: ['天地盖盒', '翻盖书型盒', '双开门盒'],
    crafts: ['烫金/烫银', '局部UV', '击凸/压纹', '特种纸裱糊'],
  },
  {
    slug: 'dragon-boat',
    title: '端午定制礼盒',
    shortTitle: '端午礼盒',
    desc: '粽礼与节令定制，精品灰板裏糊，非瓦楞更有质感',
    longDesc: '端午礼盒强调节日氛围与产品保护。采用精品灰板裏糊工艺，盒型挺括、手感细腻，适合品牌节令礼盒与企业团购。',
    image: '/images/catalog/Arched_red_happiness_box_017.webp',
    gallery: ['/images/catalog/Arched_red_happiness_box_017.webp', '/images/catalog/Arched_red_happiness_box_017_open.webp'],
    tags: ['拱形结构', '节令礼赠', '红金国风'],
    features: ['非瓦楞精品路线', '内衬可定制', '公版与专属设计均可'],
    structures: ['拱形盒', '天地盖', '分层内托'],
    crafts: ['烫金', '压纹', '覆膜', '特种纸裏糊'],
  },
  {
    slug: 'cosmetics',
    title: '化妆品礼盒',
    shortTitle: '化妆品礼盒',
    desc: '护肤美妆套装包装，提升品牌高级感与开盒仪式',
    longDesc: '化妆品礼盒注重开盒体验与品牌调性。常见磁吸翻盖、异形结构、抽屉等，内托可按瓶罐造型定制。',
    image: '/images/catalog/Cosmetics_clover_rigid_box_002.webp',
    gallery: ['/images/catalog/Cosmetics_clover_rigid_box_002.webp', '/images/catalog/Cosmetics_clover_rigid_box_002_open.webp', '/images/catalog/Cosmetics_red_logo_box_005.webp', '/images/catalog/Cosmetics_red_logo_box_005_open.webp', '/images/catalog/Heart_red_quilted_box_006.webp', '/images/catalog/Heart_red_quilted_box_006_open.webp'],
    tags: ['异形盒', '内衬定制', '开盒仪式'],
    features: ['瓶罐定位内托', '磁吸/丝带开合', '适合套装与节日限定'],
    structures: ['异形盒', '翻盖盒', '抽屉盒'],
    crafts: ['烫金', '丝绒裏糊', '局部UV', '特种纸'],
  },
  {
    slug: 'health',
    title: '保健品礼盒',
    shortTitle: '保健品礼盒',
    desc: '滋补与健康产品包装，传递品质与信任感',
    longDesc: '保健品礼盒强调稳重与礼赠属性。高密度灰板精装方案，可配置瓶托、罐托与套装仓位。',
    image: '/images/catalog/Gift_blue_mandala_box_003.webp',
    gallery: ['/images/catalog/Gift_blue_mandala_box_003.webp', '/images/catalog/Gift_blue_mandala_box_003_open.webp', '/images/catalog/Tea_woodgrain_tin_box_004.webp', '/images/catalog/Tea_woodgrain_tin_box_004_open.webp', '/images/catalog/Watch_black_round_insert_box_008.webp', '/images/catalog/Watch_black_round_insert_box_008_open.webp'],
    tags: ['茶礼套装', '高密度灰板', '礼赠属性'],
    features: ['承托稳固', '可做套装分层', '外观风格可定制'],
    structures: ['天地盖', '木纹裏糊', '书型盒'],
    crafts: ['烫金', '特种纸', '压纹', '环保水性胶'],
  },
  {
    slug: 'wine',
    title: '酒类礼盒',
    shortTitle: '酒类礼盒',
    desc: '白酒红酒烈酒精品礼盒，单支双支与手提配套',
    longDesc: '酒类礼盒兼顾承重、保护与礼品形象。提供单支、双支结构，内托稳固防震。',
    image: '/images/catalog/Spirits_double_bottle_box_001.webp',
    gallery: ['/images/catalog/Spirits_double_bottle_box_001.webp', '/images/catalog/Spirits_double_bottle_box_001_open.webp', '/images/catalog/Spirits_red_landscape_box_010.webp', '/images/catalog/Spirits_red_landscape_box_010_open.webp', '/images/catalog/Wine_tan_gold_bottle_box_018.webp', '/images/catalog/Wine_tan_gold_bottle_box_018_open.webp'],
    tags: ['单支精装', '双支装', '承重结构'],
    features: ['承重结构稳固', '瓶身定位防震', '可配套外提袋'],
    structures: ['单支天地盖', '双支对开', '书型酒盒'],
    crafts: ['烫金', '植绒内衬', '压纹', '局部UV'],
  },
  {
    slug: 'coffee-food',
    title: '咖啡 / 食品礼盒',
    shortTitle: '咖啡食品礼盒',
    desc: '咖啡零食创意包装，分格与开窗结构可选',
    longDesc: '咖啡与食品礼盒强调品牌差异化。分格内托、抽屉与创意结构常见，适合精品食品与礼赠。',
    image: '/images/catalog/Gift_navy_gold_frame_box_014.webp',
    gallery: ['/images/catalog/Gift_navy_gold_frame_box_014.webp', '/images/catalog/Gift_navy_gold_frame_box_014_open.webp', '/images/catalog/Red_compartment_gift_box_021.webp', '/images/catalog/Red_compartment_gift_box_021_open.webp'],
    tags: ['分格内托', '食品礼赠', '创意结构'],
    features: ['结构创意空间大', '适合礼盒套装', '可做系列化视觉'],
    structures: ['分格天地盖', '抽屉盒', '金框精品盒'],
    crafts: ['烫金', '覆膜', '压纹', '特种纸'],
  },
];

export function getProductBySlug(slug: string) {
  return products.find((p) => p.slug === slug);
}
