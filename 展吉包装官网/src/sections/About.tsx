import { useRef, useState, useEffect } from 'react';
import { MapPin, Calendar, Users, Target } from 'lucide-react';

const milestones = [
  { year: '2012', event: '展吉包装成立，专注灰板裱糊盒生产' },
  { year: '2015', event: '扩大产能，引进自动化生产设备' },
  { year: '2018', event: '服务客户突破500家，建立设计团队' },
  { year: '2021', event: '通过FSC环保认证，拓展海外市场' },
  { year: '2024', event: '智能化升级，年产能力突破500万只' },
  { year: '2026', event: '深耕15周年，持续创新精品包装' },
];

const factoryShots = [
  { src: '/images/catalog/Tea_black_calligraphy_set_box_013_open.webp', alt: '企业VIP公关礼盒' },
  { src: '/images/catalog/Wine_tan_gold_bottle_box_018_open.webp', alt: '单支酒盒内托' },
  { src: '/images/catalog/Cosmetics_clover_rigid_box_002_open.webp', alt: '化妆品异形内托' },
  { src: '/images/catalog/Wooden_mahogany_watch_box_019_open.webp', alt: '木盒分格结构' },
];

export default function About() {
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
    <section id="about" ref={ref} className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-start">
          <div className={`transition-all duration-700 ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'}`}>
            <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-3">About Us</span>
            <h2 className="text-3xl lg:text-4xl font-bold text-navy mb-6">
              关于展吉包装
            </h2>
            <p className="text-muted-foreground leading-relaxed mb-6">
              上海展吉包装制品有限公司成立于2012年，坐落于上海市青浦区，是一家专注于精品灰板裱糊包装盒研发、设计、生产的企业。
              十五年来，我们始终坚持"品质为先、客户至上"的经营理念，为食品、化妆品、保健品、珠宝首饰等行业客户提供高品质的包装解决方案。
            </p>
            <p className="text-muted-foreground leading-relaxed mb-8">
              公司拥有完整的生产流水线，配备先进的裁板机、印刷机、裱糊机、压泡机等设备，从设计到生产一站式服务，
              支持小批量打样和大规模量产，满足不同客户的多样化需求。
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-4 bg-cream rounded-xl">
                <MapPin className="w-5 h-5 text-gold" />
                <div>
                  <div className="text-xs text-muted-foreground">公司地址</div>
                  <div className="text-sm font-medium text-navy">上海市青浦区</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-cream rounded-xl">
                <Calendar className="w-5 h-5 text-gold" />
                <div>
                  <div className="text-xs text-muted-foreground">成立时间</div>
                  <div className="text-sm font-medium text-navy">2012年</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-cream rounded-xl">
                <Users className="w-5 h-5 text-gold" />
                <div>
                  <div className="text-xs text-muted-foreground">团队规模</div>
                  <div className="text-sm font-medium text-navy">80+人</div>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 bg-cream rounded-xl">
                <Target className="w-5 h-5 text-gold" />
                <div>
                  <div className="text-xs text-muted-foreground">专注领域</div>
                  <div className="text-sm font-medium text-navy">精品裱糊盒</div>
                </div>
              </div>
            </div>
          </div>

          <div className={`transition-all duration-700 delay-200 ${visible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'}`}>
            <h3 className="text-xl font-bold text-navy mb-6">发展历程</h3>
            <div className="relative">
              <div className="absolute left-3 top-2 bottom-2 w-px bg-gold/30" />
              <div className="space-y-6">
                {milestones.map((m) => (
                  <div key={m.year} className="relative flex gap-4 pl-10">
                    <div className="absolute left-0 top-1.5 w-6 h-6 bg-gold/20 rounded-full flex items-center justify-center">
                      <div className="w-2.5 h-2.5 bg-gold rounded-full" />
                    </div>
                    <div>
                      <span className="text-gold font-bold text-sm">{m.year}</span>
                      <p className="text-navy/80 text-sm mt-0.5">{m.event}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={`mt-16 lg:mt-20 transition-all duration-700 delay-300 ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
          <div className="flex items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-block text-gold text-sm font-semibold tracking-widest uppercase mb-2">Craft Detail</span>
              <h3 className="text-2xl lg:text-3xl font-bold text-navy">开盒工艺实拍</h3>
            </div>
            <p className="hidden sm:block text-sm text-muted-foreground max-w-md text-right">
              从原料裱糊到开盒结构，实拍展示精品礼盒工艺细节
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
            {factoryShots.map((shot) => (
              <div key={shot.src} className="relative aspect-[3/4] overflow-hidden bg-[#1c1c1c]">
                <img
                  src={shot.src}
                  alt={shot.alt}
                  loading="lazy"
                  className="w-full h-full object-contain p-1 hover:scale-[1.02] transition-transform duration-700"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy/80 to-transparent p-3 pointer-events-none">
                  <span className="text-white text-xs font-medium">{shot.alt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
