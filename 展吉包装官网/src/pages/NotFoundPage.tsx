import { Link, useLocation } from 'react-router';
import Seo from '../components/Seo';

export default function NotFoundPage() {
  const location = useLocation();

  return (
    <main className="min-h-[60vh] bg-cream flex items-center justify-center px-4 py-20 text-center">
      <Seo
        title="页面未找到 | 展吉包装"
        description="您访问的页面不存在，请返回展吉包装官网继续浏览。"
        path={location.pathname}
        noindex
      />
      <div>
        <div className="font-display text-7xl font-semibold text-gold mb-3">404</div>
        <h1 className="font-display text-2xl font-semibold text-navy mb-3">页面未找到</h1>
        <p className="text-muted-foreground mb-8">链接可能已更新，您可以返回首页或查看产品与案例。</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="px-6 py-3 bg-gold text-navy font-semibold">返回首页</Link>
          <Link to="/products" className="px-6 py-3 border border-navy/20 text-navy">产品中心</Link>
          <Link to="/cases" className="px-6 py-3 border border-navy/20 text-navy">案例展示</Link>
        </div>
      </div>
    </main>
  );
}
