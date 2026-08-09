import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import { cases } from '../data/cases';

const filters = ['全部', '纪念品礼盒', '端午礼盒', '化妆品礼盒', '保健品礼盒', '酒类礼盒', '咖啡/食品礼盒', '精品定制'];

export default function CasesPage() {
  const [active, setActive] = useState('全部');
  const list = useMemo(
    () => (active === '全部' ? cases : cases.filter((c) => c.category === active)),
    [active]
  );

  return (
    <>
      <Seo
        title="案例展示 | 展吉包装精品裱糊礼盒"
        description="精选实拍精品灰板裱糊礼盒作品，每盒展示关上与打开两种状态。"
        path="/cases"
      />
      <PageHero
        title="案例展示"
        subtitle="精选实拍精品灰板裱糊礼盒作品，每盒展示关上与打开两种状态。"
        crumbs={[{ label: '案例展示' }]}
      />
      <section className="py-14 lg:py-20 bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap gap-2 mb-10">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => setActive(f)}
                className={`px-4 py-2 text-sm transition-colors ${
                  active === f
                    ? 'bg-navy text-white'
                    : 'bg-white text-navy/70 hover:text-navy border border-border'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {list.map((item) => (
              <Link
                key={item.id}
                to={`/cases/${item.id}`}
                className="group block bg-white overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-500 hover:-translate-y-1"
              >
                <div className="aspect-[4/3] overflow-hidden bg-navy/[0.03]">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                    loading="lazy"
                  />
                </div>
                <div className="p-5">
                  <div className="text-xs text-gold mb-1.5">{item.category}</div>
                  <h2 className="font-display text-lg font-semibold text-navy mb-2 group-hover:text-gold transition-colors">
                    {item.title}
                  </h2>
                  <p className="text-sm text-muted-foreground line-clamp-2">{item.summary}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
