import { useRef, useState } from 'react';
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
import {
  trackFormSubmit,
  trackWechatCopy,
  trackPhoneClick,
  trackLeadEvent,
} from '../lib/baiduTracking';
import { getLeadAttribution } from '../lib/leadAttribution';
import { LeadSubmissionError, submitLead } from '../lib/leadSubmission';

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

function getInitialForm(): FormState {
  const inquiry = new URLSearchParams(window.location.search).get('inquiry') || '';
  return { ...emptyForm, product: inquiry };
}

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
  const [form, setForm] = useState<FormState>(getInitialForm);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const inFlightRef = useRef(false);
  const submissionIdRef = useRef(crypto.randomUUID());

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
    if (inFlightRef.current) return;

    const name = form.name.trim();
    const phone = form.phone.trim().replace(/[\s-]/g, '').replace(/^\+?86/, '');
    if (!name) {
      setError('请填写您的姓名。');
      return;
    }
    if (!/^(?:1[3-9]\d{9}|0\d{2,3}\d{7,8})$/.test(phone)) {
      setPhoneError('请输入正确的手机号或带区号座机。');
      return;
    }
    if (!consent) {
      setError('请先阅读并同意隐私政策。');
      return;
    }
    // Honeypot: bots commonly fill hidden website fields.
    if (website) return;

    inFlightRef.current = true;
    setSubmitting(true);
    setError(null);
    setPhoneError(null);
    trackLeadEvent('submit_attempt', sourceLabel);

    const consentAt = new Date().toISOString();
    const payload = {
      name,
      phone,
      company: form.company.trim() || '未填写',
      product: form.product || '未选择',
      quantity: form.quantity || '未选择',
      message: form.message.trim() || '无',
      source: sourceLabel,
      submission_id: submissionIdRef.current,
      consent_version: '2026-08-21',
      consent_at: consentAt,
      ...getLeadAttribution(),
      _subject: `展吉包装${sourceLabel} — ${name} / ${phone}`,
      _template: 'table',
      _captcha: 'false',
    };

    try {
      await submitLead(FORM_ENDPOINT, payload);
      trackFormSubmit(sourceLabel);
      setSubmitted(true);
    } catch (submitError) {
      const message =
        submitError instanceof LeadSubmissionError
          ? submitError.message
          : '提交服务暂时不可用，表单内容已保留。';
      setError(`${message} 您也可以直接拨打电话或添加微信。`);
      trackLeadEvent('submit_error', `${sourceLabel}:${submitError instanceof LeadSubmissionError ? submitError.kind : 'unknown'}`);
    } finally {
      inFlightRef.current = false;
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
            setConsent(false);
            submissionIdRef.current = crypto.randomUUID();
          }}
          className="text-sm text-navy/60 hover:text-navy transition-colors"
        >
          再留一条
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`space-y-4 ${className}`} noValidate>
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label htmlFor="inquiry-website">网站</label>
        <input
          id="inquiry-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-navy mb-1.5">您的姓名 *</label>
          <input
            required
            type="text"
            name="name"
            autoComplete="name"
            maxLength={30}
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
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            aria-invalid={Boolean(phoneError)}
            aria-describedby={phoneError ? 'inquiry-phone-error' : undefined}
            value={form.phone}
            onChange={(e) => {
              setForm({ ...form, phone: e.target.value });
              setPhoneError(null);
            }}
            className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm"
            placeholder="请输入电话"
          />
          {phoneError && (
            <p id="inquiry-phone-error" className="mt-1 text-xs text-wine">
              {phoneError}
            </p>
          )}
        </div>
      </div>
      {!compact && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-navy mb-1.5">公司名称</label>
            <input
              type="text"
              name="company"
              autoComplete="organization"
              maxLength={100}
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
          maxLength={1000}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="w-full px-4 py-2.5 bg-cream border border-border focus:outline-none focus:ring-2 focus:ring-gold/50 text-sm resize-none"
          placeholder="请描述尺寸、盒型、工艺要求等..."
        />
      </div>
      <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            setError(null);
          }}
          className="mt-0.5 accent-[#c9a227]"
        />
        <span>
          我已阅读并同意
          <Link to="/privacy" target="_blank" className="text-gold hover:underline">
            《隐私政策》
          </Link>
          ，同意展吉包装使用上述信息联系并提供报价。
        </span>
      </label>
      {error && (
        <div className="flex items-start gap-2 text-sm text-wine bg-wine/5 border border-wine/20 px-4 py-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gold text-navy font-bold hover:bg-gold/90 transition-colors shadow-gold disabled:opacity-60"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        {submitting ? '提交中…' : '提交并获取微信号'}
      </button>
      <p className="text-xs text-center text-muted-foreground">
        提交成功后将通知业务，并展示微信号 {WECHAT_ID}
      </p>
    </form>
  );
}
