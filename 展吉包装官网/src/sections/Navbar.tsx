import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Menu, X, Phone } from 'lucide-react';
import { CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from '../data/contact';
import { trackPhoneClick, BAIDU_CONVERT } from '../lib/baiduTracking';

const homeAnchors = [
  { label: '首页', href: '/#hero' },
  { label: '产品中心', href: '/products' },
  { label: '案例展示', href: '/cases' },
  { label: '工艺实力', href: '/#craftsmanship' },
  { label: '关于我们', href: '/#about' },
  { label: '联系我们', href: '/#contact' },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [location.pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  const solid = scrolled || !isHome;

  const go = (href: string) => {
    setMobileOpen(false);
    if (href.startsWith('/#')) {
      const id = href.slice(2);
      if (isHome) {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      } else {
        navigate(href);
      }
      return;
    }
    navigate(href);
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        solid ? 'bg-white/95 backdrop-blur-md shadow-sm' : 'bg-white/75 backdrop-blur-md'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/images/logo-mark.webp"
              alt="展吉包装"
              className="h-10 w-auto"
            />
            <div className="text-navy">
              <div className="font-display text-xl font-bold tracking-wide leading-tight">展吉包装</div>
              <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-navy/75 hidden sm:block">
                Zhanji Packaging
              </div>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-7">
            {homeAnchors.map((item) => (
              <button
                key={item.href}
                onClick={() => go(item.href)}
                className="text-sm font-semibold text-navy/85 transition-colors hover:text-gold"
              >
                {item.label}
              </button>
            ))}
            <a
              href={`tel:${CONTACT_PHONE}`}
              data-agl-cvt={BAIDU_CONVERT.PHONE}
              onClick={() => trackPhoneClick('导航栏')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gold text-navy text-sm font-semibold hover:bg-gold/90 transition-colors shadow-gold"
            >
              <Phone className="w-4 h-4" />
              询价热线
            </a>
          </div>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-lg transition-colors text-navy"
            aria-label="菜单"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-t shadow-lg">
          <div className="px-4 py-4 space-y-1">
            {homeAnchors.map((item) => (
              <button
                key={item.href}
                onClick={() => go(item.href)}
                className="block w-full text-left px-4 py-3 text-navy/80 hover:text-navy hover:bg-cream rounded-lg transition-colors"
              >
                {item.label}
              </button>
            ))}
            <a
              href={`tel:${CONTACT_PHONE}`}
              data-agl-cvt={BAIDU_CONVERT.PHONE}
              onClick={() => trackPhoneClick('导航栏移动')}
              className="flex items-center gap-2 px-4 py-3 mt-2 bg-gold/10 text-navy rounded-lg font-medium"
            >
              <Phone className="w-4 h-4" />
              {CONTACT_PHONE_DISPLAY}
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
