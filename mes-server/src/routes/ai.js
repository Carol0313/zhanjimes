// AI 模块：DeepSeek 文本 + 视觉 OCR（送货单识别）
import { currentNodeDef } from '../nodeDefs.js';

const BASE = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-v4-flash';

// 视觉模型（送货单 OCR）。DeepSeek 官方 API 不看图，需另配，例如智谱 GLM-4V：
// VISION_BASE_URL=https://open.bigmodel.cn/api/paas/v4
// VISION_MODEL=glm-4v-flash
// VISION_API_KEY=...
const VISION_BASE = process.env.VISION_BASE_URL || process.env.DEEPSEEK_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4';
const VISION_MODEL = process.env.VISION_MODEL || 'glm-4v-flash';
const VISION_KEY = process.env.VISION_API_KEY || process.env.DEEPSEEK_API_KEY;

async function deepseek(messages, { json = false } = {}) {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error('服务器未配置 DEEPSEEK_API_KEY');
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: json ? 0.1 : 0.8,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`DeepSeek API 错误: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.choices[0].message.content;
}

/** 视觉模型：看送货单照片 → JSON */
async function visionOcrDelivery(dataUrl) {
  if (!VISION_KEY) throw new Error('未配置视觉识别密钥（VISION_API_KEY），请联系老板配置后再用拍照收货');
  const res = await fetch(`${VISION_BASE.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${VISION_KEY}` },
    body: JSON.stringify({
      model: VISION_MODEL,
      temperature: 0.1,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `你是包装厂收料助手。这是一张送货单/收货单照片（可能手写）。请识别并只返回 JSON：
{
  "supplier": "送货单位或供应商名称，没有则空字符串",
  "date": "送货日期 YYYY-MM-DD，没有则空字符串",
  "docNo": "单据号，没有则空字符串",
  "plate": "车牌号，没有则空字符串",
  "driverPhone": "司机电话，没有则空字符串",
  "items": [
    { "name": "品名", "spec": "规格补充", "quantity": 数量数字, "unit": "单位", "unitPrice": 单价数字或null, "amount": 金额数字或null }
  ],
  "rawHint": "一两句大白话摘要，给不识字的师傅听"
}
注意：数量必须是数字；看不清的字段用空或 null；不要编造不存在的行。`,
            },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`视觉识别失败：${res.status} ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  let content = data.choices?.[0]?.message?.content || '';
  // 有的模型会包 ```json
  const m = content.match(/\{[\s\S]*\}/);
  if (m) content = m[0];
  return JSON.parse(content);
}

export default async function aiRoutes(app) {
  const prisma = app.prisma;
  const auth = { preHandler: [app.authenticate] };

  // 🎤 语音报数解析：自然语言 → 结构化报数
  // 所有登录员工可用（不含任何敏感数据）
  app.post('/api/ai/parse-report', auth, async (request, reply) => {
    const { text, nodeKey } = request.body ?? {};
    if (!text?.trim()) return reply.code(400).send({ error: '请输入报数内容' });
    try {
      const content = await deepseek([
        {
          role: 'system',
          content: `你是包装厂车间的报数助手。把员工的口语报数解析成 JSON。
只返回 JSON，字段：actualQty(实际产出数量,整数或null)、defectQty(不合格/废品数量,整数或null)、defectAction(处理方式,只能是"返工"/"报废"/"补做"/null)、remark(其他值得记录的信息,字符串或null)。
例子："模切完了出了4950个废了50" → {"actualQty":4950,"defectQty":50,"defectAction":"报废","remark":null}`,
        },
        { role: 'user', content: `环节：${nodeKey || '未知'}。报数内容：${text}` },
      ], { json: true });
      const parsed = JSON.parse(content);
      return { parsed };
    } catch (e) {
      return reply.code(502).send({ error: `AI 解析失败：${e.message}` });
    }
  });

  // 📰 AI 每日晨报：厂长和老板可见
  // 权限红线：director 的数据不含售价/毛利；admin 可选带产值汇总
  app.post('/api/ai/morning-brief', { preHandler: [app.requireRole(['admin', 'director'])] }, async (request, reply) => {
    const isAdmin = request.user.role === 'admin';
    const orders = await prisma.order.findMany({
      where: { completed: false },
      include: { nodes: { orderBy: { id: 'asc' } } },
    });
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const lines = orders.map((o) => {
      const def = currentNodeDef(o);
      const node = o.nodes.find((n) => n.status === 'pending');
      const overdue = new Date(o.deadline + 'T00:00:00') < today;
      const daysLeft = Math.ceil((new Date(o.deadline + 'T00:00:00') - today) / 86400000);
      return `- ${o.code} ${o.product}（${o.customer}）：当前环节「${def?.name ?? '—'}」，交期${o.deadline}（${overdue ? '已逾期！' : `剩${daysLeft}天`}）${node?.plannedDate ? `，本环节计划${node.plannedDate}` : ''}${isAdmin ? `，订单金额${o.saleAmount}元` : ''}`;
    });

    if (!lines.length) return { brief: '今天没有在产订单，全厂可以喘口气了。' };

    try {
      const brief = await deepseek([
        {
          role: 'system',
          content: `你是包装厂的贴心生产助理，给厂长写每日晨报。要求：
1. 开头一句亲切的早安问候（带日期感）
2. 用清晰的条目总结每张在产订单的状态
3. 重点标出逾期或交期紧张的订单，给出一句行动建议
4. 语气有人味儿、接地气，像同事说话，不要太正式
5. 全文200字以内，不要泄露任何价格信息`,
        },
        { role: 'user', content: `今天是${today.toLocaleDateString('zh-CN')}，在产订单情况：\n${lines.join('\n')}` },
      ]);
      return { brief, orderCount: orders.length };
    } catch (e) {
      return reply.code(502).send({ error: `AI 晨报生成失败：${e.message}` });
    }
  });

  // 📷 送货单 OCR：仓管/老板拍照识别（李东一键收货）
  app.post('/api/ai/ocr-delivery', { preHandler: [app.requireRole(['admin', 'warehouse'])] }, async (request, reply) => {
    const { image } = request.body ?? {};
    if (!image || typeof image !== 'string' || !image.startsWith('data:image/')) {
      return reply.code(400).send({ error: '请上传送货单照片' });
    }
    // 限制约 8MB base64
    if (image.length > 11 * 1024 * 1024) {
      return reply.code(400).send({ error: '照片太大，请离近一点重拍或压缩后再试' });
    }
    try {
      if (process.env.OCR_MOCK === '1') {
        return {
          parsed: {
            supplier: '送货单位',
            date: new Date().toISOString().slice(0, 10),
            docNo: '',
            plate: '',
            driverPhone: '',
            items: [
              { name: '示例材料', spec: '', quantity: 100, unit: '个', unitPrice: null, amount: null },
            ],
            rawHint: '（模拟识别）请核对品名和数量后点确认',
          },
        };
      }
      const parsed = await visionOcrDelivery(image);
      if (!parsed.items) parsed.items = [];
      parsed.items = parsed.items
        .filter((it) => it && (it.name || '').trim())
        .map((it) => ({
          name: String(it.name || '').trim(),
          spec: String(it.spec || '').trim(),
          quantity: Number(it.quantity) || 0,
          unit: String(it.unit || '个').trim() || '个',
          unitPrice: it.unitPrice != null && it.unitPrice !== '' ? Number(it.unitPrice) : null,
          amount: it.amount != null && it.amount !== '' ? Number(it.amount) : null,
        }));
      return { parsed };
    } catch (e) {
      return reply.code(502).send({ error: e.message || '识别失败' });
    }
  });

  /** 视觉：供应商对账单 / 结算单 → 明细行 */
  async function visionOcrStatement(dataUrl) {
    if (!VISION_KEY) throw new Error('未配置视觉识别密钥（VISION_API_KEY）');
    const res = await fetch(`${VISION_BASE.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${VISION_KEY}` },
      body: JSON.stringify({
        model: VISION_MODEL,
        temperature: 0.1,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `你是包装厂财务对账助手。这是一张供应商/印刷厂/物流对账单或结算单（可能是截图、PDF 页、Excel 打印件）。请识别并只返回 JSON：
{
  "vendor": "供应商名称，没有则空字符串",
  "periodStart": "账期开始 YYYY-MM-DD，没有则空",
  "periodEnd": "账期结束 YYYY-MM-DD，没有则空",
  "statementTotal": 对方合计金额数字或null,
  "lines": [
    {
      "lineDate": "YYYY-MM-DD 或空",
      "summary": "品名/摘要",
      "quantity": 数量或null,
      "unitPrice": 单价或null,
      "amount": 金额数字,
      "partnerRef": "对方单号/发票号或空",
      "orderCodeHint": "若能看出展吉订单号如 ZJ-2026-001 则填，否则空"
    }
  ],
  "rawHint": "一两句摘要"
}
注意：金额必须是数字；合计行可省略；看不清的用空或 null；不要编造。`,
              },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      const t = await res.text();
      throw new Error(`视觉识别失败：${res.status} ${t.slice(0, 200)}`);
    }
    const data = await res.json();
    let content = data.choices?.[0]?.message?.content || '';
    const m = content.match(/\{[\s\S]*\}/);
    if (m) content = m[0];
    return JSON.parse(content);
  }

  // 📷 对账单 OCR：老板/财务
  app.post('/api/ai/ocr-statement', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const { image } = request.body ?? {};
    if (!image || typeof image !== 'string' || !image.startsWith('data:image/')) {
      return reply.code(400).send({ error: '请上传对账单照片或截图' });
    }
    if (image.length > 11 * 1024 * 1024) {
      return reply.code(400).send({ error: '图片太大，请压缩后再试' });
    }
    try {
      if (process.env.OCR_MOCK === '1') {
        return {
          parsed: {
            vendor: '华裕印刷厂',
            periodStart: '2026-01-01',
            periodEnd: '2026-03-31',
            statementTotal: 18800,
            lines: [
              { lineDate: '2026-01-15', summary: '封面印刷', quantity: 5000, unitPrice: 1.2, amount: 6000, partnerRef: '', orderCodeHint: 'ZJ-2026-001' },
              { lineDate: '2026-02-20', summary: '内页印刷', quantity: 8000, unitPrice: 0.8, amount: 6400, partnerRef: '', orderCodeHint: '' },
              { lineDate: '2026-03-10', summary: '外发印刷合计', quantity: null, unitPrice: null, amount: 6400, partnerRef: 'HY-033', orderCodeHint: '' },
            ],
            rawHint: '（模拟识别）华裕印刷厂 1–3 月对账单，请核对后导入',
          },
        };
      }
      const parsed = await visionOcrStatement(image);
      if (!parsed.lines) parsed.lines = [];
      parsed.lines = parsed.lines
        .filter((it) => it && (Number(it.amount) || 0) !== 0)
        .map((it) => ({
          lineDate: String(it.lineDate || '').slice(0, 10),
          summary: String(it.summary || '').trim() || '未识别品名',
          quantity: it.quantity != null && it.quantity !== '' ? Number(it.quantity) : null,
          unitPrice: it.unitPrice != null && it.unitPrice !== '' ? Number(it.unitPrice) : null,
          amount: Number(it.amount) || 0,
          partnerRef: String(it.partnerRef || ''),
          orderCodeHint: String(it.orderCodeHint || ''),
        }));
      parsed.vendor = String(parsed.vendor || '').trim();
      parsed.periodStart = String(parsed.periodStart || '').slice(0, 10);
      parsed.periodEnd = String(parsed.periodEnd || '').slice(0, 10);
      parsed.statementTotal = parsed.statementTotal != null ? Number(parsed.statementTotal) : null;
      parsed.rawHint = String(parsed.rawHint || '');
      return { parsed };
    } catch (e) {
      return reply.code(502).send({ error: e.message || '识别失败' });
    }
  });

  // 💬 老板智能问答（仅 admin，数据含成本；非 admin 一律拒绝）
  app.post('/api/ai/ask', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const { question } = request.body ?? {};
    if (!question?.trim()) return reply.code(400).send({ error: '请输入问题' });
    const orders = await prisma.order.findMany({ include: { nodes: true, items: true } });
    const summary = orders.map((o) => {
      const def = currentNodeDef(o);
      const paper = o.items.reduce((s, pi) => s + pi.price * pi.quantity, 0);
      const outsource = o.nodes.reduce((s, n) => s + (n.outsourceFee ?? 0), 0);
      return `${o.code} ${o.product} 客户${o.customer} 金额${o.saleAmount} 纸张成本${paper} 外协${outsource} 刀模${o.knifeMoldFee} 状态${o.completed ? '已完结' : def?.name} 交期${o.deadline}`;
    }).join('\n');
    try {
      const answer = await deepseek([
        { role: 'system', content: '你是展吉包装的经营分析助手，只服务老板。基于给定订单数据如实回答问题，数据里没有的就明说不知道，不要编造。回答简洁，用中文。' },
        { role: 'user', content: `订单数据：\n${summary}\n\n问题：${question}` },
      ]);
      return { answer };
    } catch (e) {
      return reply.code(502).send({ error: `AI 问答失败：${e.message}` });
    }
  });
}
