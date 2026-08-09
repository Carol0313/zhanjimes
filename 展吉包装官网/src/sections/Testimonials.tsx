import { useRef, useState, useEffect } from 'react';
import { Star, Quote } from 'lucide-react';

const testimonials = [
  {
    name: '王经理',
    company: '某知名月饼品牌',
    content: '和展吉合作三年了，每年的中秋礼盒都是他们做的。品质稳定，交期准时，设计团队也很专业，能准确理解我们的品牌调性。',
    rating: 5,
  },
  {
    name: '李总',
    company: '上海某化妆品公司',
    content: '我们的高端护肤线包装一直交给展吉，灰板裱糊的质感确实比普通纸盒好太多，客户反馈礼盒开箱体验很棒。',
    rating: 5,
  },
  {
    name: '张采购',
    company: '某保健品企业',
    content: '从打样到大货，整个过程沟通顺畅。小批量试单也能接，很适合我们新品推广阶段的需求。推荐！',
    rating: 5,
  },
];

export default function Testimonials() {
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
    <section ref={ref} className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className={`text-center mb-16 transition-all duration-700 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
          <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-3">Testimonials</span>
          <h2 className="text-3xl lg:text-4xl font-bold text-navy mb-4">客户评价</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            来自合作客户的真实反馈
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 lg:gap-8">
          {testimonials.map((t, i) => (
            <div
              key={i}
              className={`relative bg-cream rounded-2xl p-6 lg:p-8 transition-all duration-500 ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
              style={{ transitionDelay: `${i * 150}ms` }}
            >
              <Quote className="w-8 h-8 text-gold/30 mb-4" />
              <p className="text-navy/80 mb-6 leading-relaxed">{t.content}</p>
              <div className="flex items-center gap-1 mb-4">
                {Array.from({ length: t.rating }).map((_, j) => (
                  <Star key={j} className="w-4 h-4 fill-gold text-gold" />
                ))}
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-navy/10 rounded-full flex items-center justify-center text-navy font-bold text-sm">
                  {t.name[0]}
                </div>
                <div>
                  <div className="font-semibold text-navy text-sm">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.company}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
