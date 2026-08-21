import { useRef, useState, useEffect } from 'react';
import { Check, Shield, Leaf, Award } from 'lucide-react';

const features = [
  {
    icon: Shield,
    title: '高密度灰板',
    desc: '采用1.5mm-3.0mm高密度灰板，结构稳固不变形，承重能力强',
  },
  {
    icon: Award,
    title: '精装裱糊工艺',
    desc: '手工裱糊+机械辅助，确保每一处折边平整、贴合紧密',
  },
  {
    icon: Leaf,
    title: '环保材质',
    desc: '选用FSC认证纸张，水性环保胶水，符合出口环保标准',
  },
  {
    icon: Check,
    title: '表面精加工',
    desc: '支持烫金、UV、覆膜、压纹、丝印等多种表面工艺',
  },
];

const shots = [
  { src: '/images/catalog/Tea_woodgrain_tin_box_004_open.webp', alt: '木纹茶礼开盒结构' },
  { src: '/images/catalog/Luxury_black_gold_drawer_box_007_open.webp', alt: '黑金抽屉内托细节', offset: 'mt-8' },
  { src: '/images/catalog/Jewelry_teal_latch_box_009.webp', alt: '青绿金扣精品裱糊', offset: '-mt-8' },
  { src: '/images/catalog/Spirits_double_bottle_box_001_open.webp', alt: '双支酒盒内托工艺' },
];

export default function Craftsmanship() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.15 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="craftsmanship" ref={ref} className="py-20 lg:py-28 bg-cream relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_10%_20%,rgba(201,169,110,0.12),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_90%_80%,rgba(30,58,95,0.06),transparent_45%)]" />
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className={`relative transition-all duration-700 ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'}`}>
            <div className="grid grid-cols-2 gap-3">
              {shots.map((shot) => (
                <div
                  key={shot.src}
                  className={`rounded-2xl shadow-card bg-[#1c1c1c] overflow-hidden p-1.5 ${shot.offset ?? ''}`}
                >
                  <img
                    src={shot.src}
                    alt={shot.alt}
                    className="w-full h-52 lg:h-64 object-contain"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className={`transition-all duration-700 delay-200 ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}>
            <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-3">Craftsmanship</span>
            <h2 className="text-3xl lg:text-4xl font-bold text-navy mb-6">
              灰板裱糊工艺<br />精品包装的核心
            </h2>
            <p className="text-muted-foreground mb-8 leading-relaxed">
              区别于普通瓦楞纸盒，灰板裱糊盒采用硬纸板为骨架，外裱精美面纸，
              成品挺括有型、质感高端。自2012年持续积累工艺经验，我们对每一道工序精益求精，
              从灰板裁切、开槽、折边到裱糊、压泡，每一步都严格把控。
            </p>

            <div className="grid sm:grid-cols-2 gap-5">
              {features.map((f) => (
                <div key={f.title} className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-gold/10 rounded-lg flex items-center justify-center">
                    <f.icon className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-navy mb-1">{f.title}</h4>
                    <p className="text-sm text-muted-foreground">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
