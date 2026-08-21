import { Link, useParams } from 'react-router';
import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import { getProductBySlug, products } from '../data/products';
import { getCasesByProductSlug } from '../data/cases';
import NotFoundPage from './NotFoundPage';
import { trackLeadEvent } from '../lib/baiduTracking';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const product = slug ? getProductBySlug(slug) : undefined;
  const [galleryState, setGalleryState] = useState({ slug, index: 0 });

  if (!product) return <NotFoundPage />;

  const relatedCases = getCasesByProductSlug(product.slug);
  const others = products.filter((p) => p.slug !== product.slug).slice(0, 3);
  const gallery = product.gallery?.length ? product.gallery : [product.image];
  const activeImage = galleryState.slug === slug ? galleryState.index : 0;
  const mainImage = gallery[Math.min(activeImage, gallery.length - 1)];

  return (
    <>
      <Seo
        title={`${product.title}定制 | 展吉包装`}
        description={product.desc}
        path={`/products/${product.slug}`}
        image={`https://www.zhanjipacks.com${product.image}`}
      />
      <PageHero
        title={product.title}
        subtitle={product.desc}
        crumbs={[
          { label: '产品中心', to: '/products' },
          { label: product.shortTitle },
        ]}
      />

      <section className="py-16 lg:py-20 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            <div>
              <div className="overflow-hidden shadow-card bg-navy/[0.03] mb-3">
                <img src={mainImage} alt={product.title} className="w-full aspect-[4/3] object-cover" />
              </div>
              {gallery.length > 1 && (
                <div className="grid grid-cols-4 gap-2">
                  {gallery.map((img, i) => (
                    <button
                      key={img}
                      type="button"
                      onClick={() => setGalleryState({ slug, index: i })}
                      className={`overflow-hidden border-2 transition-colors ${
                        i === activeImage ? 'border-gold' : 'border-transparent hover:border-gold/40'
                      }`}
                    >
                      <img src={img} alt="" className="w-full aspect-square object-cover" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="text-muted-foreground leading-relaxed mb-8">{product.longDesc}</p>
              <ul className="space-y-3 mb-8">
                {product.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-navy/80">
                    <Check className="w-5 h-5 text-gold flex-shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                to={`/?inquiry=${encodeURIComponent(product.title)}#contact`}
                onClick={() => trackLeadEvent('cta_click', `产品:${product.slug}`)}
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-gold text-navy font-semibold hover:bg-gold/90 transition-colors shadow-gold"
              >
                咨询此类定制 <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 mt-14">
            <div className="bg-white p-6 lg:p-8 shadow-card">
              <h3 className="font-display text-lg font-semibold text-navy mb-4">常见结构</h3>
              <div className="flex flex-wrap gap-2">
                {product.structures.map((s) => (
                  <span key={s} className="px-3 py-1.5 bg-cream text-navy/75 text-sm">
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="bg-white p-6 lg:p-8 shadow-card">
              <h3 className="font-display text-lg font-semibold text-navy mb-4">表面工艺</h3>
              <div className="flex flex-wrap gap-2">
                {product.crafts.map((c) => (
                  <span key={c} className="px-3 py-1.5 bg-cream text-navy/75 text-sm">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {relatedCases.length > 0 && (
        <section className="py-16 lg:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="flex items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="font-display text-2xl lg:text-3xl font-semibold text-navy mb-2">相关案例</h2>
                <p className="text-muted-foreground text-sm">同品类精品灰板裱糊作品精选</p>
              </div>
              <Link to="/cases" className="text-gold text-sm font-medium inline-flex items-center gap-1 hover:gap-2 transition-all">
                全部案例 <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {relatedCases.map((c) => (
                <Link key={c.id} to={`/cases/${c.id}`} className="group block overflow-hidden shadow-card hover:shadow-card-hover transition-all">
                  <div className="aspect-[4/3] overflow-hidden bg-navy/[0.03]">
                    <img src={c.image} alt={c.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" loading="lazy" />
                  </div>
                  <div className="p-5 bg-white">
                    <div className="text-xs text-gold mb-1">{c.category}</div>
                    <h3 className="font-medium text-navy group-hover:text-gold transition-colors">{c.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="py-16 bg-cream border-t border-border/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-2xl font-semibold text-navy mb-8">其他品类</h2>
          <div className="grid sm:grid-cols-3 gap-5">
            {others.map((p) => (
              <Link key={p.slug} to={`/products/${p.slug}`} className="group flex items-center gap-4 bg-white p-4 shadow-card hover:shadow-card-hover transition-all">
                <img src={p.image} alt={p.title} className="w-20 h-20 object-contain bg-cream p-1 flex-shrink-0" loading="lazy" />
                <div>
                  <div className="font-medium text-navy group-hover:text-gold transition-colors">{p.shortTitle}</div>
                  <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.desc}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
