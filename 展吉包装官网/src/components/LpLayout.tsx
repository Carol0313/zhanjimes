import { Link } from 'react-router';
import { Outlet } from 'react-router';
import { Phone } from 'lucide-react';
import {
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
  CONTACT_ADDRESS,
  COMPANY_NAME,
} from '../data/contact';
import IcpBeian from './IcpBeian';
import { trackPhoneClick, BAIDU_CONVERT } from '../lib/baiduTracking';
import ScrollToTop from './ScrollToTop';
import BaiduTracking from './BaiduTracking';

/** Minimal chrome for paid-ad landing pages — no chatbot, no Shanghai-factory pitch. */
export default function LpLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <ScrollToTop />
      <BaiduTracking />
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-border/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/lp/premium-gift-box" className="flex items-center gap-2.5">
            <img src="/images/logo-mark.webp" alt="展吉包装" className="h-9 w-auto" />
            <span className="font-display text-lg font-semibold text-navy tracking-wide">展吉包装</span>
          </Link>
          <a
            href={`tel:${CONTACT_PHONE}`}
            data-agl-cvt={BAIDU_CONVERT.PHONE}
            onClick={() => trackPhoneClick('落地页顶栏')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gold text-navy text-sm font-semibold hover:bg-gold/90 transition-colors"
          >
            <Phone className="w-4 h-4" />
            <span className="hidden sm:inline">询价 {CONTACT_PHONE_DISPLAY}</span>
            <span className="sm:hidden">询价电话</span>
          </a>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-border/80 bg-navy text-white/70 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center text-xs sm:text-sm space-y-1">
          <div className="text-white/90 font-medium">{COMPANY_NAME}</div>
          <div>{CONTACT_ADDRESS}</div>
          <div className="pt-2 text-white/50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <span>© {new Date().getFullYear()} 展吉包装 · 精品灰板裱糊礼盒</span>
            <IcpBeian className="text-white/50" />
          </div>
        </div>
      </footer>
    </div>
  );
}
