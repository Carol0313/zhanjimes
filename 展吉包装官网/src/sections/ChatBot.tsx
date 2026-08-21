import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, User, Phone } from 'lucide-react';
import {
  CONTACT_ADDRESS,
  CONTACT_PHONE,
  CONTACT_PHONE_DISPLAY,
  WECHAT_ID,
} from '../data/contact';
import { trackLeadEvent, trackPhoneClick, trackWechatCopy } from '../lib/baiduTracking';

interface Message {
  role: 'user' | 'bot';
  content: string;
}

const welcomeMessage = `您好！我是展吉包装的**包小秘**。

我可以帮您了解：
• 材质工艺（灰板、面纸、烫金等）
• 起订量与大致报价区间
• 盒型结构与定制流程

复杂需求建议直接**加微信 ${WECHAT_ID}** 或拨打 **${CONTACT_PHONE_DISPLAY}**，沟通更快。`;

const knowledgeBase: { keywords: string[]; response: string }[] = [
  {
    keywords: ['材质', '灰板', '材料', '纸板', '纸张'],
    response: `我们主要使用**高密度灰板**作为骨架材料，厚度有1.5mm、2.0mm、2.5mm、3.0mm等规格可选。外裱面纸可选铜版纸、特种纸、艺术纸、充皮纸等，表面可搭配烫金、UV、覆膜（亮膜/哑膜）、压纹、丝印等工艺。所有材料均符合环保标准，可出口。`,
  },
  {
    keywords: ['起订量', '最少', '最低', '多少量', '小批量', '数量'],
    response: `我们的起订量比较灵活：
• **常规起订量**：500只起
• **小批量**：200-500只也可接单，单价会略高一些
• **打样**：1只即可打样，打样费根据盒型复杂度300-800元不等，大货下单后可抵扣

具体数量可以告诉我您的产品类型和需求，我帮您估算最优方案。`,
  },
  {
    keywords: ['盒型', '结构', '天地盖', '抽屉', '翻盖', '书型', '盒型选择'],
    response: `我们支持的常见盒型有：
• **天地盖盒** - 经典高档，适合月饼、茶叶、保健品
• **翻盖书型盒** - 磁吸翻盖，适合化妆品、首饰
• **抽屉盒** - 抽拉式，适合巧克力、小礼品
• **双开门盒** - 对称双开，仪式感强
• **异形盒** - 圆形、心形、多边形等

您是什么产品？我可以推荐最适合的盒型。`,
  },
  {
    keywords: ['价格', '报价', '多少钱', '费用', '成本'],
    response: `包装价格受多个因素影响：尺寸、盒型、材质、表面工艺与数量。

一般来说，天地盖礼盒大货单价约在 **8-30元/只**。准确报价需要尺寸或参考样。

建议添加微信 **${WECHAT_ID}**，或致电 **${CONTACT_PHONE_DISPLAY}**，我们为您核算方案。`,
  },
  {
    keywords: ['微信', '加微信', 'vx', '微信号'],
    response: `欢迎添加业务微信详谈：

微信：**${WECHAT_ID}**

也可拨打：**${CONTACT_PHONE_DISPLAY}**

把尺寸、参考图发过来，我们尽快给您结构与报价建议。`,
  },
  {
    keywords: ['时间', '交期', '多久', '周期', '几天', '工期'],
    response: `不同阶段的周期如下：
• **设计确认**：1-3天
• **打样寄送**：3-5天
• **大货生产**：7-15天（视数量而定）
• **旺季**（中秋前2个月）：建议提前30-45天下单

常规订单从确认到交货约 **15-20天**。`,
  },
  {
    keywords: ['流程', '怎么定制', '怎么合作', '步骤', '怎么做'],
    response: `我们的定制流程很简单：
1️⃣ **需求沟通** - 告诉我们产品、数量、预算
2️⃣ **设计打样** - 设计师出图，免费打样寄送
3️⃣ **样品确认** - 您确认样品细节，签字封样
4️⃣ **批量生产** - 标准化流水线生产，QC全程质检
5️⃣ **成品检验** - 出货前全检/抽检
6️⃣ **交付售后** - 安全包装发货

整个过程有专属客服一对一跟进，省心省力！`,
  },
  {
    keywords: ['设计', '图案', 'logo', '印刷', '定制图案'],
    response: `我们提供免费设计服务！您只需要提供：
• Logo源文件（AI/PDF/PSD格式最佳）
• 产品信息（尺寸、重量等）
• 设计参考或风格偏好

设计师会在1-3天内出3D效果图供您确认。如果您没有设计想法，我们也可以根据您的品牌调性提供设计方案。`,
  },
  {
    keywords: ['环保', '出口', '认证', 'FSC', '检测'],
    response: `我们的材料和工艺均符合环保要求：
• ✅ FSC森林认证纸张
• ✅ 水性环保胶水
• ✅ 符合欧盟ROHS标准
• ✅ 支持出口报关

如需特定检测报告，请提前告知。`,
  },
  {
    keywords: ['地址', '在哪', '工厂', '参观', '上海'],
    response: `我们的工厂位于：
📍 **${CONTACT_ADDRESS}**

欢迎您来厂参观考察！请提前预约，我们会安排专人接待。`,
  },
  {
    keywords: ['瓦楞', '区别', '灰板和瓦楞'],
    response: `灰板裱糊盒与普通瓦楞纸盒的主要区别：

| 对比项 | 灰板裱糊盒 | 瓦楞纸盒 |
|--------|-----------|---------|
| 质感 | 挺括、硬朗、高档 | 偏软、普通 |
| 承重 | 强，适合较重产品 | 一般 |
| 外观 | 精美，可做复杂工艺 | 简单 |
| 成本 | 较高 | 较低 |
| 适用 | 礼品、化妆品、珠宝 | 普通商品、快递包装 |

如果您的品牌定位中高端，强烈推荐灰板裱糊盒！`,
  },
];

function getBotResponse(input: string): string {
  const lower = input.toLowerCase();
  for (const kb of knowledgeBase) {
    if (kb.keywords.some((k) => lower.includes(k))) {
      return kb.response;
    }
  }

  // Default fallback
  const fallbacks = [
    `感谢您的咨询！这个问题我需要为您转接专业客服来详细解答。

📞 **建议直接联系**：
• 电话：${CONTACT_PHONE_DISPLAY}
• 微信：${WECHAT_ID}

客服会为您提供更精准的方案和报价！`,

    `您好！关于这个问题，建议您直接和我们的业务经理沟通，可以获得更专业的建议。

📞 **联系方式**：
• 电话：${CONTACT_PHONE_DISPLAY}
• 微信：${WECHAT_ID}

欢迎随时咨询！`,
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([{ role: 'bot', content: welcomeMessage }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    const userMsg = input.trim();
    trackLeadEvent('cta_click', '客服消息');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setInput('');
    setTyping(true);

    setTimeout(() => {
      const reply = getBotResponse(userMsg);
      setMessages((prev) => [...prev, { role: 'bot', content: reply }]);
      setTyping(false);
    }, 800 + Math.random() * 600);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating Button */}
      {!open && (
        <button
          onClick={() => {
            setOpen(true);
            trackLeadEvent('cta_click', '打开在线客服');
          }}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-gold text-navy rounded-full shadow-gold flex items-center justify-center hover:scale-105 transition-transform"
          title="包小秘在线客服"
        >
          <MessageCircle className="w-6 h-6" />
        </button>
      )}

      {/* Chat Window */}
      {open && (
        <div className="fixed bottom-6 right-6 z-50 w-[360px] max-w-[calc(100vw-48px)] h-[500px] max-h-[calc(100vh-100px)] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-border">
          {/* Header */}
          <div className="bg-navy px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-gold rounded-full flex items-center justify-center">
                <Bot className="w-5 h-5 text-navy" />
              </div>
              <div>
                <div className="text-white font-semibold text-sm">包小秘</div>
                <div className="text-white/50 text-[10px]">展吉包装智能助手</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/60 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-cream/50">
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                  msg.role === 'bot' ? 'bg-gold/20' : 'bg-navy/10'
                }`}>
                  {msg.role === 'bot' ? <Bot className="w-4 h-4 text-gold" /> : <User className="w-4 h-4 text-navy" />}
                </div>
                <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'bot'
                    ? 'bg-white text-navy/80 rounded-tl-sm shadow-sm'
                    : 'bg-navy text-white rounded-tr-sm'
                }`}>
                  {msg.content.split(/(\*\*.*?\*\*)/).map((part, j) =>
                    part.startsWith('**') && part.endsWith('**') ? (
                      <strong key={j} className={msg.role === 'bot' ? 'text-navy' : 'text-gold'}>
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <span key={j}>{part}</span>
                    )
                  )}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex gap-2">
                <div className="w-7 h-7 rounded-full bg-gold/20 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-gold" />
                </div>
                <div className="bg-white px-4 py-2.5 rounded-2xl rounded-tl-sm shadow-sm">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-navy/30 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 bg-navy/30 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 bg-navy/30 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="px-3 py-2 bg-white border-t flex gap-2 overflow-x-auto">
            {['材质工艺', '起订量', '盒型结构', '定制流程'].map((q) => (
              <button
                key={q}
                onClick={() => {
                  setMessages((prev) => [...prev, { role: 'user', content: q }]);
                  setTyping(true);
                  setTimeout(() => {
                    const reply = getBotResponse(q);
                    setMessages((prev) => [...prev, { role: 'bot', content: reply }]);
                    setTyping(false);
                  }, 800);
                }}
                className="px-3 py-1.5 bg-cream text-navy text-xs rounded-full whitespace-nowrap hover:bg-gold/20 transition-colors"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <div className="p-3 bg-white border-t flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="请输入您的问题..."
              className="flex-1 px-3 py-2 bg-cream border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gold/50"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || typing}
              className="w-9 h-9 bg-gold text-navy rounded-lg flex items-center justify-center hover:bg-gold/90 transition-colors disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          {/* Contact CTA */}
          <div className="px-3 py-2 bg-navy/5 border-t flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted-foreground shrink-0">需要人工？</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(WECHAT_ID);
                  trackWechatCopy('在线客服');
                  setMessages((prev) => [
                    ...prev,
                    {
                      role: 'bot',
                      content: `微信号 **${WECHAT_ID}** 已复制，请打开微信添加好友详谈报价与打样。`,
                    },
                  ]);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-gold text-navy text-xs font-medium hover:bg-gold/90 transition-colors"
              >
                加微信
              </button>
              <a
                href={`tel:${CONTACT_PHONE}`}
                onClick={() => trackPhoneClick('在线客服')}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-navy text-white text-xs font-medium hover:bg-navy/90 transition-colors"
              >
                <Phone className="w-3 h-3" />
                电话
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
