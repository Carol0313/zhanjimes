import { useRef, useState, useEffect } from 'react';
import { Clock, HeartHandshake, Settings, PackageCheck, Gem, Headphones } from 'lucide-react';

const reasons = [
  {
    icon: Clock,
    title: '自2012年起深耕行业',
    desc: '成立于2012年，积累了丰富的工艺经验和行业资源，懂您的需求',
  },
  {
    icon: Gem,
    title: '精品灰板裱糊',
    desc: '专注非瓦楞精品盒，挺括有型、质感出众，提升产品档次',
  },
  {
    icon: HeartHandshake,
    title: '一站式服务',
    desc: '从设计、打样到生产、交付，全流程服务，让您省心省力',
  },
  {
    icon: Settings,
    title: '灵活定制',
    desc: '支持各种尺寸、盒型、材质、工艺定制，满足个性化需求',
  },
  {
    icon: PackageCheck,
    title: '严格品控',
    desc: 'IQC来料检、IPQC过程检、OQC出货检，三重质量保障',
  },
  {
    icon: Headphones,
    title: '快速响应',
    desc: '专属客服一对一跟进，报价快、打样快、交货快',
  },
];

export default function WhyUs() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} className="py-20 lg:py-28 bg-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
          <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-3">Why Choose Us</span>
          <h2 className="text-3xl lg:text-4xl font-bold text-navy mb-4">为什么选择展吉包装</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            六大核心优势，让您的包装选择更有保障
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {reasons.map((r, i) => (
            <div
              key={r.title}
              className={`group bg-white rounded-2xl p-6 lg:p-8 shadow-card hover:shadow-card-hover transition-all duration-500 hover:-translate-y-1 ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              <div className="w-14 h-14 bg-navy/5 rounded-xl flex items-center justify-center mb-5 group-hover:bg-gold/10 transition-colors">
                <r.icon className="w-7 h-7 text-navy group-hover:text-gold transition-colors" />
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">{r.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{r.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
