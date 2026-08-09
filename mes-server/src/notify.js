// 流程通知引擎：订单每推进一步
//   · 当前环节负责人 → 收「正式待办」（必须有动作处理）
//   · 下一环节负责人 → 收「预告」（提前知会，可提前备料/排产）
//   · 订单完结 → 通知老板和财务（成本已归集）
// 操作者本人不重复通知。
import { NODE_DEFS } from './nodeDefs.js';

async function createRows(prisma, rows) {
  if (rows.length) await prisma.notification.createMany({ data: rows });
}

/** 节点推进（完成/跳过/新建订单）后调用。order 需为最新状态（含 nodes）。 */
export async function notifyFlowAdvance(prisma, order, actorName) {
  const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
  const rows = [];
  const push = (u, type, nodeKey, content) => {
    if (u.name === actorName) return; // 不通知操作者本人
    rows.push({ userId: u.id, type, orderId: order.id, nodeKey, content });
  };

  const idx = order.completed ? NODE_DEFS.length : order.nodes.findIndex((n) => n.status === 'pending');

  if (idx >= NODE_DEFS.length) {
    // 订单完结
    for (const u of users.filter((u) => ['admin', 'finance'].includes(u.role))) {
      push(u, 'done', null, `订单 ${order.code}（${order.product}）已发货完结，专属成本已归集，可查看成本卡`);
    }
  } else {
    const def = NODE_DEFS[idx];
    // 正式待办：当前环节负责人
    for (const u of users.filter((u) => u.role === def.role)) {
      push(u, 'task', def.key, `订单 ${order.code}（${order.product}）已到「${def.name}」，请您处理`);
    }
    // 预告：下一环节负责人
    const nxt = NODE_DEFS[idx + 1];
    if (nxt) {
      for (const u of users.filter((u) => u.role === nxt.role)) {
        push(u, 'upcoming', nxt.key, `预告：订单 ${order.code}（${order.product}）在「${def.name}」完成后将轮到您的「${nxt.name}」，请提前准备`);
      }
    }
  }
  await createRows(prisma, rows);
}

/** 订单被退回到某环节：加急通知该环节负责人重做 */
export async function notifyReturn(prisma, order, targetKey, reason, actorName) {
  const def = NODE_DEFS.find((d) => d.key === targetKey);
  if (!def) return;
  const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
  const rows = users
    .filter((u) => u.role === def.role && u.name !== actorName)
    .map((u) => ({
      userId: u.id,
      type: 'task',
      orderId: order.id,
      nodeKey: def.key,
      content: `退回重做：订单 ${order.code}（${order.product}）被退回到「${def.name}」，原因：${reason}`,
    }));
  await createRows(prisma, rows);
}
