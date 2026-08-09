import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import { products } from '../data/products';

export default function ProductsPage() {
  return (
    <>
      <Seo
        title="产品中心 | 展吉包装精品礼盒定制"
        description="精品灰板裱糊包装盒，覆盖纪念品、端午、化妆品、保健品、酒类与咖啡食品等礼盒定制。"
        path="/products"
      />
      <PageHero
        title="产品中心"
        subtitle="精品灰板裱糊包装盒，覆盖纪念品、端午、化妆品、保健品、酒类与咖啡食品等礼盒定制。"
        crumbs={[{ label: '产品中心' }]}
      />
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {products.map((p) => (
              <Link
                key={p.slug}
                to={`/products/${p.slug}`}
                className="group block bg-white overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-500 hover:-translate-y-1"
              >
                <div className="relative aspect-[5/6] overflow-hidden bg-[#1c1c1c]">
                  <img
                    src={p.image}
                    alt={p.title}
                    className="w-full h-full object-contain p-1 group-hover:scale-[1.02] transition-transform duration-700"
                    loading="lazy"
                  />
                </div>
                <div className="p-6">
                  <h2 className="font-display text-xl font-semibold text-navy mb-2">{p.title}</h2>
                  <p className="text-sm text-muted-foreground mb-4 line-clamp-2">{p.desc}</p>
                  <div className="flex flex-wrap gap-2 mb-5">
                    {p.tags.map((tag) => (
                      <span key={tag} className="px-2.5 py-1 bg-cream text-navy/70 text-xs">
                        {tag}
                      </span>
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-gold text-sm font-medium group-hover:gap-2.5 transition-all">
                    查看详情 <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
