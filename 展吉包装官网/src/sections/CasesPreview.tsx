import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { cases } from '../data/cases';

const preview = cases.slice(0, 6);

export default function CasesPreview() {
  return (
    <section id="cases" className="py-20 lg:py-28 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-12">
          <div>
            <span className="inline-block text-gold text-sm font-semibold tracking-[0.2em] uppercase mb-3">
              Cases
            </span>
            <h2 className="font-display text-3xl lg:text-4xl font-semibold text-navy mb-3">
              案例精选
            </h2>
            <p className="text-muted-foreground max-w-xl">
              从节令礼盒到美妆酒类，精选精品灰板裱糊作品，感受结构与工艺细节。
            </p>
          </div>
          <Link
            to="/cases"
            className="inline-flex items-center gap-1.5 text-gold font-medium hover:gap-2.5 transition-all"
          >
            查看全部案例 <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {preview.map((item) => (
            <Link
              key={item.id}
              to={`/cases/${item.id}`}
              className="group block overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-500 hover:-translate-y-1"
            >
              <div className="aspect-[4/3] overflow-hidden bg-navy/[0.03]">
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                  loading="lazy"
                />
              </div>
              <div className="p-5 bg-cream/40">
                <div className="text-xs text-gold mb-1">{item.category}</div>
                <h3 className="font-display text-lg font-semibold text-navy group-hover:text-gold transition-colors">
                  {item.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
