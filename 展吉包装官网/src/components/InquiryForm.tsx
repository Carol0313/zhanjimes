import { useState } from 'react';
import { Link } from 'react-router';
import {
  Send,
  CheckCircle,
  Copy,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  WECHAT_ID,
  WECHAT_QR,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
} from '../data/contact';
import { trackFormSubmit, trackWechatCopy, trackPhoneClick, BAIDU_CONVERT } from '../lib/baiduTracking';

const FORMSPREE_ID = import.meta.env.VITE_FORMSPREE_ID as string | undefined;
const FORM_ENDPOINT =
  (import.meta.env.VITE_FORM_ENDPOINT as string | undefined) ||
  (FORMSPREE_ID
    ? FORMSPREE_ID.startsWith('http')
      ? FORMSPREE_ID
      : `https://formspree.io/f/${FORMSPREE_ID}`
    : `https://formsubmit.co/ajax/${CONTACT_EMAIL}`);

type FormState = {
  name: string;
  phone: string;
  company: string;
  product: string;
  quantity: string;
  message: string;
};

const emptyForm: FormState = {
  name: '',
  phone: '',
  company: '',
  product: '',
  quantity: '',
  message: '',
};

type InquiryFormProps = {
  /** Extra note in email subject, e.g. landing page source */
  sourceLabel?: string;
  className?: string;
  compact?: boolean;
};

export default function InquiryForm({
  sourceLabel = '官网询价',
  className = '',
  compact = false,
}: InquiryFormProps) {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const copyWechat = async () => {
    try {
      await navigator.clipboard.writeText(WECHAT_ID);
      setCopied(true);
      trackWechatCopy(sourceLabel);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload = {
      name: form.name,
      phone: form.phone,
      company: form.company || '未填写',
      product: form.product || '未选择',
      quantity: form.quantity || '未选择',
      message: form.message || '无',
      source: sourceLabel,
      _subject: `展吉包装${sourceLabel} — ${form.name} / ${form.phone}`,
      _template: 'table',
      _captcha: 'false',
    };

    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`提交失败（${res.status}）`);
      }

      trackFormSubmit(sourceLabel);
      setSubmitted(true);
    } catch {
      setError('网络提交失败，请直接拨打电话或添加微信，也可稍后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className={`flex flex-col items-center justify-center py-8 text-center ${className}`}>
        <CheckCircle className="w-14 h-14 text-gold mb-4" />
        <h4 className="text-xl font-semibold text-navy mb-2 font-display">留言已发送</h4>
        <p className="text-muted-foreground mb-6 max-w-md text-sm sm:text-base">
          我们已收到您的需求。为便于发送尺寸、效果图与报价沟通，请添加业务微信：
        </p>
        <div className="w-full max-w-sm bg-cream border border-gold/30 p-6 mb-5">
          <img src={WECHAT_QR} alt="微信二维码" className="w-36 h-36 mx-auto object-contain mb-4" />
          <div className="text-xs text-muted-foreground mb-2">微信号</div>
          <div className="font-display text-xl font-semibold text-navy tracking-wide mb-4">
            {WECHAT_ID}
          </div>
          <button
            type="button"
            onClick={copyWechat}
            data-agl-cvt={BAIDU_CONVERT.CONSULT}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-gold text-navy font-semibold hover:bg-gold/90 transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? '已复制微信号' : '一键复制微信号'}
          </button>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          也可直接致电{' '}
          <a
            href={`tel:${CONTACT_PHONE}`}
            data-agl-cvt={BAIDU_CONVERT.PHONE}
            onClick={() => trackPhoneClick(sourceLabel)}
            className="text-gold font-medium"
          >
            {CONTACT_PHONE_DISPLAY}
          </a>
        </p>
        <button
          type="button"
          onClick={() => {
            setSubmitted(false);
            setForm(emptyForm);
            setError(null);
          }}
          className="text-sm text-navy/60 hover:text-navy transition-colors"
        >
          再留一条
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`}>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-navy mb-1.5">您的姓名 *</label>
          <input
            required
            type="text"
            name="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            placeholder="请输入姓名"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-navy mb-1.5">联系电话 *</label>
          <input
            required
            type="tel"
            name="phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            placeholder="请输入电话"
          />
        </div>
      </div>
      {!compact && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">公司名称</label>
            <input
              type="text"
              name="company"
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
              placeholder="请输入公司名称"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">产品类型</label>
            <select
              name="product"
              value={form.product}
              onChange={(e) => setForm({ ...form, product: e.target.value })}
              className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            >
              <option value="">请选择</option>
              <option value="纪念品礼盒">纪念品礼盒</option>
              <option value="端午礼盒">端午礼盒</option>
              <option value="化妆品礼盒">化妆品礼盒</option>
              <option value="保健品礼盒">保健品礼盒</option>
              <option value="酒类礼盒">酒类礼盒</option>
              <option value="咖啡/食品礼盒">咖啡/食品礼盒</option>
              <option value="其他">其他</option>
            </select>
          </div>
        </div>
      )}
      {compact && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">产品类型</label>
            <select
              name="product"
              value={form.product}
              onChange={(e) => setForm({ ...form, product: e.target.value })}
              className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            >
              <option value="">请选择</option>
              <option value="化妆品礼盒">化妆品礼盒</option>
              <option value="保健品礼盒">保健品礼盒</option>
              <option value="酒类礼盒">酒类礼盒</option>
              <option value="食品礼盒">食品礼盒</option>
              <option value="纪念品礼盒">纪念品礼盒</option>
              <option value="其他">其他</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">预估数量</label>
            <select
              name="quantity"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            >
              <option value="">请选择</option>
              <option value="500以下">500以下（打样/小批量）</option>
              <option value="500-3000">500 - 3,000</option>
              <option value="3000-10000">3,000 - 10,000</option>
              <option value="10000以上">10,000以上</option>
            </select>
          </div>
        </div>
      )}
      {!compact && (
        <div>
          <label className="block text-sm font-medium text-navy mb-1.5">预估数量</label>
          <select
            name="quantity"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
          >
            <option value="">请选择</option>
            <option value="500以下">500以下（打样/小批量）</option>
            <option value="500-3000">500 - 3,000</option>
            <option value="3000-10000">3,000 - 10,000</option>
            <option value="10000以上">10,000以上</option>
          </select>
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-navy mb-1.5">详细需求</label>
        <textarea
          rows={compact ? 3 : 4}
          name="message"
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm resize-none"
          placeholder="请描述尺寸、盒型、工艺要求等..."
        />
      </div>
      {error && (
        <div className="flex items-start gap-2 text-sm text-wine bg-wine/5 border border-wine/20 px-4 py-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      <button
        type="submit"
        disabled={submitting}
        data-agl-cvt={BAIDU_CONVERT.FORM}
        className="w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gold text-navy font-bold hover:bg-gold/90 transition-colors shadow-gold disabled:opacity-60"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        {submitting ? '提交中…' : '提交并获取微信号'}
      </button>
      <p className="text-xs text-center text-muted-foreground">
        提交后将邮件通知业务，并展示微信号 {WECHAT_ID}。提交即表示您同意
        <Link to="/privacy" className="text-gold hover:underline">
          隐私政策
        </Link>
        。
      </p>
    </form>
  );
}
