import Seo from '../components/Seo';
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from '../data/contact';

export default function PrivacyPage() {
  return (
    <>
      <Seo
        title="隐私政策 | 展吉包装"
        description="展吉包装官网询价信息的收集、使用与保护说明。"
        path="/privacy"
      />
      <main className="bg-cream py-16 lg:py-24">
        <article className="max-w-3xl mx-auto bg-white px-6 py-10 sm:px-10 shadow-card">
          <h1 className="font-display text-3xl font-semibold text-navy mb-8">隐私政策</h1>
          <div className="space-y-6 text-sm sm:text-base text-navy/75 leading-7">
            <p>更新日期：2026年8月21日</p>
            <section>
              <h2 className="text-lg font-semibold text-navy mb-2">我们收集的信息</h2>
              <p>当您提交询价时，我们会收集姓名、联系电话、公司、产品需求及留言，并记录来源页面、广告参数和提交时间，用于识别需求来源。</p>
            </section>
            <section>
              <h2 className="text-lg font-semibold text-navy mb-2">使用目的</h2>
              <p>上述信息仅用于联系您、确认包装需求、提供打样或报价，以及分析官网获客效果。我们不会出售您的个人信息。</p>
            </section>
            <section>
              <h2 className="text-lg font-semibold text-navy mb-2">第三方服务</h2>
              <p>官网可能通过表单邮件服务传递询价，并使用百度统计分析访问和广告效果。第三方会按其隐私规则处理完成服务所必需的数据。</p>
            </section>
            <section>
              <h2 className="text-lg font-semibold text-navy mb-2">保存与保护</h2>
              <p>我们只在报价跟进和法定业务记录所需期限内保存信息，并采取合理措施限制无关人员访问。互联网传输无法保证绝对安全。</p>
            </section>
            <section>
              <h2 className="text-lg font-semibold text-navy mb-2">您的权利</h2>
              <p>如需查询、更正或删除询价信息，可致电 {CONTACT_PHONE_DISPLAY} 或发送邮件至 {CONTACT_EMAIL}。不提交表单时，您仍可直接电话或微信咨询。</p>
            </section>
          </div>
        </article>
      </main>
    </>
  );
}
