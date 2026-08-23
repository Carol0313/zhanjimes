import PageHero from '../components/PageHero';
import Seo from '../components/Seo';
import {
  COMPANY_NAME,
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
} from '../data/contact';

const sections = [
  {
    title: '我们收集哪些信息',
    body: '当您通过官网询价表单、电话或微信联系我们时，可能提供姓名、手机号、公司名称、产品类型、预估数量以及需求描述。浏览网站时，我们可能通过百度统计等工具收集匿名访问数据（如页面路径、来源），用于改进内容和投放效果。',
  },
  {
    title: '信息如何使用',
    body: '上述信息仅用于回复询价、沟通方案与报价、售后跟进，以及在您同意投放广告的前提下统计转化效果。我们不会出售个人信息。',
  },
  {
    title: '信息如何存储与保护',
    body: '询价内容通过邮件或表单服务商送达业务邮箱，由业务人员跟进。我们采取合理措施防止未经授权的访问，但不保证互联网传输绝对安全。',
  },
  {
    title: '第三方服务',
    body: '本站可能使用表单投递（如 FormSubmit / Formspree）、百度统计与百度营销转化追踪。这些服务各自适用其隐私政策。广告点击带来的访问会带有来源参数，便于我们统计投放效果。',
  },
  {
    title: '您的权利',
    body: `如需查阅、更正或删除您留下的询价信息，请致电 ${CONTACT_PHONE_DISPLAY} 或发送邮件至 ${CONTACT_EMAIL}。`,
  },
];

export default function PrivacyPage() {
  return (
    <>
      <Seo
        title="隐私政策 | 展吉包装"
        description="展吉包装官网如何收集、使用与保护您在询价和浏览过程中提供的信息。"
        path="/privacy"
      />
      <PageHero
        title="隐私政策"
        subtitle={`${COMPANY_NAME} 尊重并保护访问本站用户的个人信息。`}
        crumbs={[{ label: '隐私政策' }]}
      />
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          {sections.map((s) => (
            <article key={s.title} className="bg-white border border-border/80 p-6 sm:p-8">
              <h2 className="font-display text-xl font-semibold text-navy mb-3">{s.title}</h2>
              <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">{s.body}</p>
            </article>
          ))}
          <p className="text-xs text-muted-foreground">
            运营主体：{COMPANY_NAME} · 地址：{CONTACT_ADDRESS} · 最近更新：2026 年 8 月
          </p>
        </div>
      </section>
    </>
  );
}
