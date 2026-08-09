import { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { products } from '../data/products';

export default function Products() {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true);
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="products" ref={ref} className="py-20 lg:py-28 bg-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div
          className={`flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12 transition-all duration-700 ${
            visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          }`}
        >
          <div>
            <span className="inline-block text-gold text-sm font-semibold tracking-[0.2em] uppercase mb-3">
              Products
            </span>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold text-navy mb-3">产品中心</h2>
            <p className="text-muted-foreground max-w-xl">
              深耕精品灰板裱糊盒，六大品类覆盖节令礼盒与品牌定制
            </p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-gold font-medium hover:gap-2.5 transition-all"
          >
            进入产品中心 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {products.map((cat, i) => (
            <Link
              key={cat.slug}
              to={`/products/${cat.slug}`}
              className={`group block bg-white overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-500 hover:-translate-y-1 ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <div className="relative aspect-[5/6] overflow-hidden bg-[#1c1c1c]">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="w-full h-full object-contain p-1 group-hover:scale-[1.02] transition-transform duration-700"
                />
              </div>
              <div className="p-6">
                <h3 className="font-display text-lg font-semibold text-navy mb-2">{cat.title}</h3>
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{cat.desc}</p>
                <div className="flex flex-wrap gap-2 mb-4">
                  {cat.tags.map((tag) => (
                    <span key={tag} className="px-2.5 py-1 bg-cream text-navy/70 text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-gold text-sm font-medium group-hover:gap-2 transition-all">
                  查看详情 <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
