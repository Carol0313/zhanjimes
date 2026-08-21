import { ChevronRight, Phone, Copy } from 'lucide-react';
import { useState } from 'react';
import { WECHAT_ID, CONTACT_PHONE, CONTACT_PHONE_DISPLAY } from '../data/contact';
import { trackLeadEvent, trackPhoneClick, trackWechatCopy } from '../lib/baiduTracking';

export default function CTA() {
  const [copied, setCopied] = useState(false);

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText(WECHAT_ID);
      setCopied(true);
      trackWechatCopy('首页底部CTA');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  return (
    <section className="py-20 lg:py-28 bg-navy relative overflow-hidden">
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 left-0 w-96 h-96 bg-gold rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-gold rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center">
        <h2 className="font-display text-3xl lg:text-5xl font-semibold text-white mb-6">
          让包装成为品牌的<span className="text-gold">加分项</span>
        </h2>
        <p className="text-white/60 text-lg mb-10 max-w-2xl mx-auto leading-relaxed">
          纪念品与节令礼盒、化妆品与保健品包装，展吉提供从设计到生产的一站式定制。
          欢迎加微信详谈方案与报价。
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <a
            href="#contact"
            onClick={(e) => {
              e.preventDefault();
              trackLeadEvent('cta_click', '首页底部CTA');
              document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="group inline-flex items-center gap-2 px-8 py-4 bg-gold text-navy font-semibold text-base hover:bg-gold/90 transition-all shadow-gold"
          >
            留言获取微信号
            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </a>
          <button
            type="button"
            onClick={copyWechat}
            className="inline-flex items-center gap-2 px-8 py-4 border border-white/30 text-white font-medium text-base hover:bg-white/10 transition-all"
          >
            <Copy className="w-5 h-5" />
            {copied ? `已复制 ${WECHAT_ID}` : `复制微信 ${WECHAT_ID}`}
          </button>
          <a
            href={`tel:${CONTACT_PHONE}`}
            onClick={() => trackPhoneClick('首页底部CTA')}
            className="inline-flex items-center gap-2 px-6 py-4 text-white/70 hover:text-gold transition-colors text-sm"
          >
            <Phone className="w-4 h-4" />
            {CONTACT_PHONE_DISPLAY}
          </a>
        </div>
      </div>
    </section>
  );
}
