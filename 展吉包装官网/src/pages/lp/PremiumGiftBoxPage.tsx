import { useEffect, useState } from 'react';
import { ChevronRight, Copy, Check, Sparkles, Layers, Award } from 'lucide-react';
import Seo from '../../components/Seo';
import InquiryForm from '../../components/InquiryForm';
import { cases } from '../../data/cases';
import {
  WECHAT_ID,
  WECHAT_QR,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
} from '../../data/contact';
import { trackWechatCopy, trackPhoneClick, BAIDU_CONVERT } from '../../lib/baiduTracking';

const LP_CASES = cases.filter((c) =>
  ['box-007', 'box-002', 'box-003', 'box-001', 'box-005', 'box-012'].includes(c.id),
);

const CRAFT_POINTS = [
  {
    icon: Sparkles,
    title: '设计定调',
    desc: '结构与视觉一体规划，天地盖、书型、抽屉、异形均可定制，让礼盒先有格调。',
  },
  {
    icon: Layers,
    title: '材质工艺',
    desc: '高密度灰板裱糊，烫金烫银、局部 UV、击凸压纹、特种纸与丝绒质感可选。',
  },
  {
    icon: Award,
    title: '品质品控',
    desc: '从打样到量产三重检验，细节对齐品牌调性，适合化妆品、保健品、酒类与礼赠。',
  },
];

export default function PremiumGiftBoxPage() {
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 60);
    return () => clearTimeout(t);
  }, []);

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText(WECHAT_ID);
      setCopied(true);
      trackWechatCopy('百度落地页');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const scrollToForm = () => {
    document.getElementById('lp-inquiry')?.scrollIntoView({ behavior: 'smooth' });
  };

  const heroImage = LP_CASES[0]?.image || '/images/hero-banner.webp';

  return (
    <>
      <Seo
        title="展吉包装｜精品灰板礼盒定制 · 设计到位 · 质感高级"
        description="专注精品灰板裱糊礼盒：设计定制、烫金UV与裱糊工艺，化妆品/保健品/酒类/食品礼盒均可询价。"
        path="/lp/premium-gift-box"
        image={`https://www.zhanjipacks.com${heroImage}`}
        noindex
      />

      {/* Hero — one composition: brand, headline, support, CTA, full-bleed image */}
      <section className="relative min-h-[100svh] flex items-end sm:items-center overflow-hidden">
        <div className="absolute inset-0">
          <img
            src={heroImage}
            alt="精品灰板裱糊礼盒"
            className="w-full h-full object-cover object-center scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/85 to-navy/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-transparent to-navy/30" />
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-16 sm:py-28">
          <div
            className={`max-w-xl border-l-4 border-gold pl-5 sm:pl-8 transition-all duration-1000 ${
              loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
            }`}
          >
            <p className="text-gold text-sm tracking-[0.28em] mb-4 font-semibold">ZHANJI PACKAGING</p>
            <h1
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-[1.12] mb-3"
              style={{ textShadow: '0 2px 24px rgba(0,0,0,0.4)' }}
            >
              展吉包装
            </h1>
            <p
              className="font-display text-xl sm:text-2xl lg:text-3xl text-gold font-semibold mb-5"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.35)' }}
            >
              精品灰板裱糊礼盒 · 设计到位 · 质感高级
            </p>
            <p className="text-white/90 text-base sm:text-lg max-w-md leading-relaxed mb-8">
              以设计与工艺定义档次：烫金、UV、裱糊质感一站定制，打样到量产可询价。
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={scrollToForm}
                className="group inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gold text-navy font-bold hover:bg-gold/90 transition-all shadow-gold"
              >
                立即询价定制
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <a
                href={`tel:${CONTACT_PHONE}`}
                data-agl-cvt={BAIDU_CONVERT.PHONE}
                onClick={() => trackPhoneClick('百度落地页英雄区')}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 border-2 border-white text-white font-bold hover:bg-white hover:text-navy transition-all"
              >
                电话 {CONTACT_PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Design / craft / quality */}
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-3xl lg:text-4xl font-semibold text-navy mb-3">设计 · 工艺 · 品质</h2>
            <p className="text-muted-foreground leading-relaxed">
              不做廉价纸箱路线。我们专注精品灰板裱糊，让礼盒在开合与触感上，先完成品牌表达。
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
            {CRAFT_POINTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="space-y-3">
                <div className="w-12 h-12 bg-navy/5 flex items-center justify-center">
                  <Icon className="w-6 h-6 text-gold" />
                </div>
                <h3 className="font-display text-xl font-semibold text-navy">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Cases */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-3xl lg:text-4xl font-semibold text-navy mb-2">精品案例</h2>
              <p className="text-muted-foreground text-sm sm:text-base">实拍成品，看结构与表面工艺。</p>
            </div>
            <button
              type="button"
              onClick={scrollToForm}
              className="text-sm font-semibold text-gold hover:text-navy transition-colors self-start"
            >
              按此风格询价 →
            </button>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
            {LP_CASES.map((item, i) => (
              <figure
                key={item.id}
                className={`relative overflow-hidden bg-cream aspect-[4/5] group ${
                  i === 0 ? 'col-span-2 lg:col-span-1 lg:row-span-1' : ''
                }`}
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <figcaption className="absolute inset-x-0 bottom-0 p-3 sm:p-4 bg-gradient-to-t from-navy/90 to-transparent">
                  <div className="text-white text-sm font-medium font-display">{item.title}</div>
                  <div className="text-white/70 text-xs mt-0.5">{item.category}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Inquiry */}
      <section id="lp-inquiry" className="py-16 lg:py-24 bg-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-5 gap-10 lg:gap-14">
            <div className="lg:col-span-2 space-y-6">
              <div>
                <h2 className="font-display text-3xl font-semibold text-navy mb-3">获取方案与报价</h2>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  留下姓名与电话，我们将尽快回复。也可直接加微信发送尺寸与参考图。
                </p>
              </div>
              <div className="bg-white p-6 border border-border/80 text-center">
                <div className="text-sm font-semibold text-navy mb-3 font-display">扫码添加微信</div>
                <img
                  src={WECHAT_QR}
                  alt={`微信 ${WECHAT_ID}`}
                  className="w-40 h-40 mx-auto object-contain mb-3"
                />
                <div className="text-xs text-muted-foreground mb-3">微信：{WECHAT_ID}</div>
                <button
                  type="button"
                  onClick={copyWechat}
                  data-agl-cvt={BAIDU_CONVERT.CONSULT}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gold/15 text-navy text-sm font-semibold hover:bg-gold/25 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? '已复制' : '复制微信号'}
                </button>
              </div>
            </div>
            <div className="lg:col-span-3 bg-white p-6 lg:p-8 border border-border/80">
              <InquiryForm sourceLabel="百度落地页询价" compact />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
