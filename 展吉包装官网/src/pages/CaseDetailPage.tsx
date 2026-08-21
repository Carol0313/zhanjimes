import { Link, useParams } from 'react-router';
import { ArrowRight } from 'lucide-react';
import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import { getCaseById, cases } from '../data/cases';
import { getProductBySlug } from '../data/products';
import { WECHAT_ID, WECHAT_QR, CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from '../data/contact';
import NotFoundPage from './NotFoundPage';
import { trackLeadEvent, trackPhoneClick } from '../lib/baiduTracking';

export default function CaseDetailPage() {
  const { id } = useParams();
  const item = id ? getCaseById(id) : undefined;
  if (!item) return <NotFoundPage />;

  const product = item.productSlug ? getProductBySlug(item.productSlug) : undefined;
  const related = cases.filter((c) => c.category === item.category && c.id !== item.id).slice(0, 3);

  return (
    <>
      <Seo
        title={`${item.title} | 展吉包装案例`}
        description={item.summary}
        path={`/cases/${item.id}`}
        image={`https://www.zhanjipacks.com${item.image}`}
      />
      <PageHero
        title={item.title}
        subtitle={item.summary}
        crumbs={[
          { label: '案例展示', to: '/cases' },
          { label: item.title },
        ]}
      />

      <section className="py-16 lg:py-20 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid lg:grid-cols-5 gap-10 lg:gap-12">
            <div className="lg:col-span-3 space-y-3">
              <div className="bg-white shadow-card overflow-hidden">
                <img src={item.image} alt={`${item.title}（关上）`} className="w-full aspect-[4/3] object-cover" />
              </div>
              {item.gallery && item.gallery.length > 1 && (
                <div className="grid grid-cols-2 gap-3">
                  {item.gallery.map((img, i) => (
                    <div key={img} className="bg-white shadow-card overflow-hidden">
                      <div className="bg-navy/[0.03]">
                        <img
                          src={img}
                          alt={`${item.title}${i === 0 ? '关上' : '打开'}`}
                          className="w-full aspect-[4/3] object-cover"
                          loading="lazy"
                        />
                      </div>
                      <div className="px-3 py-2 text-xs text-muted-foreground bg-white">
                        {i === 0 ? '关上' : '打开'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="lg:col-span-2">
              <div className="bg-white p-6 lg:p-8 shadow-card h-full">
                <div className="text-sm text-gold mb-2">{item.category}</div>
                <h2 className="font-display text-2xl font-semibold text-navy mb-4">{item.title}</h2>
                <p className="text-muted-foreground leading-relaxed mb-6">{item.summary}</p>
                <h3 className="text-sm font-semibold text-navy mb-3">工艺亮点</h3>
                <div className="flex flex-wrap gap-2 mb-8">
                  {item.highlights.map((h) => (
                    <span key={h} className="px-3 py-1.5 bg-cream text-navy/75 text-sm">
                      {h}
                    </span>
                  ))}
                </div>
                {product && (
                  <Link
                    to={`/products/${product.slug}`}
                    className="inline-flex items-center gap-1.5 text-navy text-sm font-medium hover:text-gold transition-colors mb-6"
                  >
                    查看「{product.shortTitle}」品类详情 <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
                <div className="pt-6 border-t border-border">
                  <p className="text-sm text-muted-foreground mb-4">
                    喜欢这个方向？欢迎加微信沟通结构、材质与起订量。
                  </p>
                  <div className="flex items-center gap-4 mb-5">
                    <img src={WECHAT_QR} alt="微信二维码" className="w-24 h-24 object-contain bg-cream p-1" />
                    <div className="space-y-2 text-sm text-navy">
                      <div>
                        微信：<span className="font-semibold text-gold">{WECHAT_ID}</span>
                      </div>
                      <div>
                        电话：
                        <a
                          href={`tel:${CONTACT_PHONE}`}
                          onClick={() => trackPhoneClick(`案例:${item.id}`)}
                          className="hover:text-gold transition-colors"
                        >
                          {CONTACT_PHONE_DISPLAY}
                        </a>
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/?inquiry=${encodeURIComponent(item.title)}#contact`}
                    onClick={() => trackLeadEvent('cta_click', `案例:${item.id}`)}
                    className="inline-flex items-center justify-center w-full gap-2 px-6 py-3.5 bg-gold text-navy font-semibold hover:bg-gold/90 transition-colors"
                  >
                    去留言并获取微信号
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 && (
        <section className="py-14 bg-white border-t border-border/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <h2 className="font-display text-2xl font-semibold text-navy mb-8">同品类更多案例</h2>
            <div className="grid sm:grid-cols-3 gap-6">
              {related.map((c) => (
                <Link key={c.id} to={`/cases/${c.id}`} className="group block overflow-hidden shadow-card hover:shadow-card-hover transition-all">
                  <div className="aspect-[4/3] overflow-hidden bg-navy/[0.03]">
                    <img src={c.image} alt={c.title} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" />
                  </div>
                  <div className="p-4 bg-white">
                    <h3 className="font-medium text-navy group-hover:text-gold transition-colors">{c.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
