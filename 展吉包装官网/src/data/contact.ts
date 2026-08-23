export const WECHAT_ID = 'nixiaolan018614';
export const WECHAT_QR = '/images/wechat-qr.webp';
export const CONTACT_PHONE = '13564630885';
export const CONTACT_PHONE_DISPLAY = '135-6463-0885';
export const CONTACT_EMAIL = '582382055@qq.com';
export const CONTACT_ADDRESS = '上海市青浦区崧春路129弄67号';

/** 对外展示 / 业务运营主体（官网文案、发票抬头以实际营业执照为准） */
export const COMPANY_NAME = '上海展吉包装制品有限公司';
/** 工信部备案主体（与域名 zhanjipacks.com 一致） */
export const ICP_SUBJECT = '上海展吉包装设计有限公司';
export const ICP_NUMBER = '沪ICP备2026039026号-1';
export const ICP_URL = 'https://beian.miit.gov.cn/';

/**
 * 线上可访问的正式站（apex）。
 * www.zhanjipacks.com 当前证书绑在 mes.zhanjipacks.com，HTTPS 握手失败，
 * 广告落地页与 canonical 一律用无 www 域名，避免百度审核打不开。
 */
export const SITE_HOST = 'zhanjipacks.com';
export const SITE_URL = `https://${SITE_HOST}`;
export const SITE_DISPLAY = SITE_HOST;
