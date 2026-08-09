import { useState } from 'react';
import { MapPin, Phone, Mail, Clock, MessageSquare, Copy, Check } from 'lucide-react';
import {
  WECHAT_ID,
  WECHAT_QR,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
  CONTACT_ADDRESS,
} from '../data/contact';
import InquiryForm from '../components/InquiryForm';
import { trackWechatCopy, trackPhoneClick, BAIDU_CONVERT } from '../lib/baiduTracking';

export default function Contact() {
  const [copied, setCopied] = useState(false);

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText(WECHAT_ID);
      setCopied(true);
      trackWechatCopy('官网联系区');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="contact" className="py-20 lg:py-28 bg-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="inline-block text-gold text-sm font-semibold tracking-[0.2em] uppercase mb-3">
            Contact Us
          </span>
          <h2 className="font-display text-3xl lg:text-4xl font-semibold text-navy mb-4">联系我们</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            填写需求后我们将收到留言邮件，并展示微信号，欢迎添加详谈结构、工艺与报价
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8 lg:gap-12">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white p-6 shadow-card">
              <h3 className="text-lg font-semibold text-navy mb-5 font-display">联系方式</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gold/10 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-navy">公司地址</div>
                    <div className="text-sm text-muted-foreground">{CONTACT_ADDRESS}</div>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gold/10 flex items-center justify-center flex-shrink-0">
                    <Phone className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-navy">咨询电话</div>
                    <a
                      href={`tel:${CONTACT_PHONE}`}
                      data-agl-cvt={BAIDU_CONVERT.PHONE}
                      onClick={() => trackPhoneClick('官网联系区')}
                      className="text-sm text-muted-foreground hover:text-gold transition-colors"
                    >
                      {CONTACT_PHONE_DISPLAY}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gold/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-navy">电子邮箱</div>
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="text-sm text-muted-foreground hover:text-gold transition-colors"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gold/10 flex items-center justify-center flex-shrink-0">
                    <Clock className="w-5 h-5 text-gold" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-navy">工作时间</div>
                    <div className="text-sm text-muted-foreground">周一至周六 8:30 - 17:30</div>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gold/10 flex items-center justify-center flex-shrink-0">
                    <MessageSquare className="w-5 h-5 text-gold" />
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-navy">微信咨询</div>
                    <div className="text-sm text-muted-foreground mb-2">微信号：{WECHAT_ID}</div>
                    <button
                      type="button"
                      onClick={copyWechat}
                      data-agl-cvt={BAIDU_CONVERT.CONSULT}
                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 bg-gold/15 text-navy hover:bg-gold/25 transition-colors"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? '已复制' : '复制微信号'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 shadow-card text-center">
              <div className="text-sm font-semibold text-navy mb-3 font-display">扫码添加微信</div>
              <div className="mx-auto w-40 h-40 bg-cream p-2 mb-3">
                <img src={WECHAT_QR} alt={`微信二维码 ${WECHAT_ID}`} className="w-full h-full object-contain" />
              </div>
              <p className="text-xs text-muted-foreground">微信：{WECHAT_ID}</p>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="bg-white p-6 lg:p-8 shadow-card">
              <h3 className="text-lg font-semibold text-navy mb-5 font-display">在线留言</h3>
              <InquiryForm sourceLabel="官网询价" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
