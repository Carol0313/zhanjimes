import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { trackLeadEvent } from '../lib/baiduTracking';

/**
 * Banner layout:
 * - Products occupy lower-center / right → keep clear
 * - Copy sits on a solid left panel for maximum prominence
 */
export default function Hero() {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <section id="hero" className="relative min-h-[100svh] flex items-start sm:items-center overflow-hidden">
      <div className="absolute inset-0">
        <img
          src="/images/hero-banner.webp"
          alt="展吉包装精品礼盒展示"
          className="w-full h-full object-cover object-[center_70%] sm:object-center"
        />
        {/* Stronger left panel + soft fade so type stays sharp */}
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/80 to-navy/20 sm:to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/40 via-transparent to-navy/45" />
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-36 sm:py-32 lg:py-36">
        <div
          className={`max-w-xl lg:max-w-2xl rounded-sm bg-navy/35 backdrop-blur-[2px] border-l-4 border-gold px-5 py-7 sm:px-8 sm:py-9 shadow-[0_12px_48px_rgba(0,0,0,0.35)] transition-all duration-1000 ${
            loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
          }`}
        >
          <p className="text-gold text-sm sm:text-base tracking-[0.28em] mb-4 font-bold">
            ZHANJI PACKAGING · SINCE 2012
          </p>
          <h1
            className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-bold text-white leading-[1.08] mb-4"
            style={{ textShadow: '0 2px 24px rgba(0,0,0,0.45)' }}
          >
            展吉包装
          </h1>
          <p
            className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-gold leading-snug mb-6"
            style={{ textShadow: '0 2px 16px rgba(0,0,0,0.35)' }}
          >
            精品灰板裱糊礼盒
          </p>
          <p
            className={`text-base sm:text-lg text-white font-medium max-w-md leading-relaxed mb-10 transition-all duration-1000 delay-200 ${
              loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
            style={{ textShadow: '0 1px 10px rgba(0,0,0,0.4)' }}
          >
            纪念品 · 端午 · 化妆品 · 保健品定制，从设计到生产一站式服务。
          </p>
          <div
            className={`flex flex-col sm:flex-row items-start gap-4 transition-all duration-1000 delay-300 ${
              loaded ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
            }`}
          >
            <a
              href="#contact"
              onClick={(e) => {
                e.preventDefault();
                trackLeadEvent('cta_click', '首页首屏');
                document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="group inline-flex items-center gap-2 px-8 py-4 bg-gold text-navy font-bold text-base hover:bg-gold/90 transition-all shadow-gold"
            >
              立即咨询定制
              <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </a>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-8 py-4 border-2 border-white text-white font-bold text-base hover:bg-white hover:text-navy transition-all"
            >
              浏览产品
            </Link>
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 hidden sm:flex flex-col items-center gap-2 text-white/50 animate-float z-10">
        <span className="text-[10px] tracking-[0.3em] font-semibold">SCROLL</span>
        <div className="w-px h-8 bg-gradient-to-b from-white/55 to-transparent" />
      </div>
    </section>
  );
}
