// AI 模块：DeepSeek 代理（Key 只存在服务端，按角色过滤数据）
import { NODE_DEFS, currentNodeDef } from '../nodeDefs.js';

const BASE = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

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
