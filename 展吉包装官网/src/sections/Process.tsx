import { useRef, useState, useEffect } from 'react';
import { Palette, Ruler, Eye, Factory, Truck, MessageCircle } from 'lucide-react';

const steps = [
  {
    icon: MessageCircle,
    title: '需求沟通',
    desc: '了解产品规格、数量、预算、交期，提供专业建议',
    num: '01',
  },
  {
    icon: Palette,
    title: '设计打样',
    desc: '设计师出图，3D效果图确认，免费打样寄送',
    num: '02',
  },
  {
    icon: Ruler,
    title: '样品确认',
    desc: '客户确认样品细节，签字封样，锁定工艺标准',
    num: '03',
  },
  {
    icon: Factory,
    title: '批量生产',
    desc: '标准化流水线生产，QC全程质检，确保品质一致',
    num: '04',
  },
  {
    icon: Eye,
    title: '成品检验',
    desc: '出货前全检/抽检，确保每一只盒子都符合标准',
    num: '05',
  },
  {
    icon: Truck,
    title: '交付售后',
    desc: '安全包装发货，提供售后跟踪，确保客户满意',
    num: '06',
  },
];

export default function Process() {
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
    <section id="process" ref={ref} className="py-20 lg:py-28 bg-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
          <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-3">Process</span>
          <h2 className="text-3xl lg:text-4xl font-bold text-navy mb-4">定制服务流程</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            从设计到交付，6步标准化流程，让您省心省力
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {steps.map((step, i) => (
            <div
              key={step.num}
              className={`relative bg-white rounded-2xl p-6 lg:p-8 shadow-card hover:shadow-card-hover transition-all duration-500 group ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              <div className="flex items-start justify-between mb-5">
                <div className="w-12 h-12 bg-navy/5 rounded-xl flex items-center justify-center group-hover:bg-gold/10 transition-colors">
                  <step.icon className="w-6 h-6 text-navy group-hover:text-gold transition-colors" />
                </div>
                <span className="text-4xl font-bold text-navy/10 group-hover:text-gold/30 transition-colors">
                  {step.num}
                </span>
              </div>
              <h3 className="text-lg font-bold text-navy mb-2">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.desc}</p>

              {/* Connector line for desktop */}
              {i < steps.length - 1 && i % 3 !== 2 && (
                <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-px bg-border" />
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
