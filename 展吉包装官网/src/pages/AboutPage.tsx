import { Link } from 'react-router';
import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import IcpBeian from '../components/IcpBeian';
import {
  COMPANY_NAME,
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE,
  ICP_SUBJECT,
  SITE_DISPLAY,
  WECHAT_ID,
} from '../data/contact';

const facts = [
  { label: '业务运营主体', value: COMPANY_NAME },
  { label: '网站备案主体', value: ICP_SUBJECT },
  { label: 'ICP 备案号', value: <IcpBeian className="text-gold" /> },
  { label: '成立年份', value: '2012 年' },
  { label: '公司地址', value: CONTACT_ADDRESS },
  { label: '联系电话', value: CONTACT_PHONE_DISPLAY },
  { label: '电子邮箱', value: CONTACT_EMAIL },
  { label: '微信', value: WECHAT_ID },
  { label: '官方网站', value: SITE_DISPLAY },
];

export default function AboutPage() {
  return (
    <>
      <Seo
        title="关于我们 | 展吉包装"
        description="上海展吉包装专注精品灰板裱糊礼盒定制。公司地址、备案信息与联系方式一目了然。"
        path="/about"
      />
      <PageHero
        title="关于展吉包装"
        subtitle="精品灰板裱糊礼盒定制：设计、打样到量产一站完成。本页公示主体、备案与联系方式，便于客户与平台审核核对。"
        crumbs={[{ label: '关于我们' }]}
      />
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="bg-white border border-border/80 p-6 sm:p-10">
            <h2 className="font-display text-2xl font-semibold text-navy mb-4">公司简介</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {COMPANY_NAME}成立于 2012 年，坐落于上海市青浦区，专注精品灰板裱糊包装盒的研发、设计与生产。
              十五年来为化妆品、保健品、酒类、食品与纪念品等客户提供从结构到表面工艺的定制方案。
            </p>
            <p className="text-muted-foreground leading-relaxed">
              我们不做廉价纸箱路线，核心能力是高密度灰板裱糊、烫金烫银、局部 UV、击凸压纹与特种纸工艺，
              支持小批量打样与大货品控交付。
            </p>
          </div>

          <div className="bg-white border border-border/80 p-6 sm:p-10">
            <h2 className="font-display text-2xl font-semibold text-navy mb-6">主体与备案信息</h2>
            <dl className="divide-y divide-border/70">
              {facts.map((item) => (
                <div key={item.label} className="py-3 grid sm:grid-cols-[10rem_1fr] gap-2 sm:gap-6">
                  <dt className="text-sm text-muted-foreground">{item.label}</dt>
                  <dd className="text-sm sm:text-base text-navy font-medium">{item.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 text-xs text-muted-foreground leading-relaxed">
              域名 {SITE_DISPLAY} 于工信部备案，备案主体为{ICP_SUBJECT}。
              投放广告时，请保证百度营销账户资质与上述主体一致，避免审核驳回。
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/#contact"
              className="inline-flex items-center justify-center px-6 py-3 bg-gold text-navy font-semibold hover:bg-gold/90 transition-colors"
            >
              在线询价
            </Link>
            <a
              href={`tel:${CONTACT_PHONE}`}
              className="inline-flex items-center justify-center px-6 py-3 border border-navy text-navy font-semibold hover:bg-navy hover:text-white transition-colors"
            >
              电话 {CONTACT_PHONE_DISPLAY}
            </a>
            <Link
              to="/privacy"
              className="inline-flex items-center justify-center px-6 py-3 text-sm text-muted-foreground hover:text-navy"
            >
              隐私政策 →
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
