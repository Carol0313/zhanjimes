import { Link } from 'react-router';
import IcpBeian from '../components/IcpBeian';
import {
  WECHAT_ID,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
  CONTACT_EMAIL,
  CONTACT_ADDRESS,
  COMPANY_NAME,
  SITE_DISPLAY,
} from '../data/contact';

export default function Footer() {
  return (
    <footer className="bg-navy text-white/60 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <img src="/images/logo-mark.webp" alt="展吉包装" className="h-10 w-auto brightness-0 invert" />
              <div>
                <div className="text-white font-display font-semibold text-lg">展吉包装</div>
                <div className="text-white/40 text-[10px] tracking-[0.18em]">ZHANJI PACKAGING</div>
              </div>
            </div>
            <p className="text-sm leading-relaxed max-w-md mb-4">
              {COMPANY_NAME}，成立于2012年，专注精品灰板裱糊包装盒定制15年。
              从设计到生产一站式服务，为品牌提供高端包装解决方案。
            </p>
            <div className="text-sm">
              <span className="text-white/40">公司地址：</span>{CONTACT_ADDRESS}
            </div>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">快速导航</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-gold transition-colors">
                  首页
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-gold transition-colors">
                  产品中心
                </Link>
              </li>
              <li>
                <Link to="/cases" className="hover:text-gold transition-colors">
                  案例展示
                </Link>
              </li>
              <li>
                <Link to="/#craftsmanship" className="hover:text-gold transition-colors">
                  工艺实力
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-gold transition-colors">
                  关于我们
                </Link>
              </li>
              <li>
                <Link to="/#contact" className="hover:text-gold transition-colors">
                  联系我们
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-gold transition-colors">
                  隐私政策
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">联系方式</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <span className="text-white/40">电话：</span>
                <a href={`tel:${CONTACT_PHONE}`} className="hover:text-gold transition-colors">
                  {CONTACT_PHONE_DISPLAY}
                </a>
              </li>
              <li>
                <span className="text-white/40">邮箱：</span>
                <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-gold transition-colors">
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <span className="text-white/40">微信：</span>
                <span className="text-gold">{WECHAT_ID}</span>
              </li>
              <li>
                <span className="text-white/40">网址：</span>
                <span>{SITE_DISPLAY}</span>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>© {new Date().getFullYear()} {COMPANY_NAME} 版权所有</div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <IcpBeian />
            <Link to="/privacy" className="hover:text-gold transition-colors">
              隐私政策
            </Link>
            <span>精品灰板裱糊盒 · {SITE_DISPLAY}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
