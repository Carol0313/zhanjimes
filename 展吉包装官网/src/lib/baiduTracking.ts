/**
 * Baidu Tongji (HM) + search-ads conversion (AGL) helpers.
 * IDs come from Vite env — leave empty in local/dev to skip loading.
 */

export const BAIDU_CONVERT = {
  /** 咨询 / 复制微信 */
  CONSULT: 1,
  /** 电话点击 */
  PHONE: 2,
  /** 表单提交 */
  FORM: 5,
} as const;

declare global {
  interface Window {
    _hmt?: Array<unknown[]>;
    _agl?: Array<unknown[]>;
  }
}

function ensureHmtArray() {
  window._hmt = window._hmt || [];
}

function ensureAglArray() {
  window._agl = window._agl || [];
}

/** Load Baidu Tongji when HM id is configured. */
export function initBaiduHm(hmId: string) {
  if (!hmId || document.getElementById('baidu-hm-script')) return;
  ensureHmtArray();
  const script = document.createElement('script');
  script.id = 'baidu-hm-script';
  script.async = true;
  script.src = `https://hm.baidu.com/hm.js?${hmId}`;
  document.head.appendChild(script);
}

/** Load Baidu AGL conversion base script when token is configured. */
export function initBaiduConvert(token: string) {
  if (!token || document.getElementById('baidu-agl-script')) return;
  ensureAglArray();
  window._agl!.push(['production', token]);
  const script = document.createElement('script');
  script.id = 'baidu-agl-script';
  script.async = true;
  script.src = `https://fxgate.baidu.com/angelia/fcagl.js?production=${encodeURIComponent(token)}`;
  document.head.appendChild(script);
}

/** Inject baidu-site-verification meta when provided. */
export function applyBaiduSiteVerify(code: string) {
  if (!code) return;
  let el = document.head.querySelector<HTMLMetaElement>('meta[name="baidu-site-verification"]');
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', 'baidu-site-verification');
    document.head.appendChild(el);
  }
  el.setAttribute('content', code);
}

/** SPA virtual pageview for Tongji. */
export function trackPageview(pathWithSearch: string) {
  ensureHmtArray();
  window._hmt!.push(['_trackPageview', pathWithSearch]);
}

function trackHmEvent(category: string, action: string, label?: string) {
  ensureHmtArray();
  window._hmt!.push(['_trackEvent', category, action, label || '']);
}

const recentConversions = new Map<string, number>();

/**
 * Fire one explicit AGL conversion for a completed user action.
 * Do not combine this with data-agl-cvt attributes.
 */
export function trackConversion(
  convertType: number,
  category: string,
  action: string,
  label?: string,
) {
  const dedupeKey = `${convertType}:${category}:${action}:${label || ''}`;
  const now = Date.now();
  if (now - (recentConversions.get(dedupeKey) || 0) < 800) return;
  recentConversions.set(dedupeKey, now);

  ensureAglArray();
  try {
    window._agl!.push([
      'track',
      [
        'convert',
        {
          convertType,
        },
      ],
    ]);
  } catch {
    /* ignore */
  }
  trackHmEvent(category, action, label);
}

export function trackFormSubmit(label = 'inquiry') {
  trackConversion(BAIDU_CONVERT.FORM, 'inquiry', 'submit_success', label);
}

export function trackWechatCopy(label = 'wechat') {
  trackConversion(BAIDU_CONVERT.CONSULT, 'consult', 'wechat_copy', label);
}

export function trackPhoneClick(label = 'tel') {
  trackConversion(BAIDU_CONVERT.PHONE, 'consult', 'phone_click', label);
}

export function trackLeadEvent(
  action: 'cta_click' | 'submit_attempt' | 'submit_error' | 'email_click',
  label = '',
) {
  trackHmEvent('lead', action, label);
}
