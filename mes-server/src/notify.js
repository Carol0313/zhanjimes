// 流程通知：节点一到你，立刻提醒；已指定责任人则只通知本人，否则按岗位广播
import { nodeDefsFor, currentNodeIndex } from './nodeDefs.js';

async function createRows(prisma, rows) {
  if (rows.length) await prisma.notification.createMany({ data: rows });
}

function label(order) {
  const tag = order.kind === 'sample' ? '打样' : '大货';
  return `${tag} ${order.code}（${order.product}）`;
}

function recipientsForNode(users, node, def) {
  if (node?.assigneeId) {
    const u = users.find((x) => x.id === node.assigneeId);
    return u ? [u] : [];
  }
  if (node?.assigneeName) {
    const u = users.find((x) => x.name === node.assigneeName);
    return u ? [u] : [];
  }
  return users.filter((u) => u.role === def.role);
}

/** 节点推进（完成/跳过/新建/分配）后调用。order 需为最新状态（含 nodes）。 */
export async function notifyFlowAdvance(prisma, order, actorName) {
  const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
  const defs = nodeDefsFor(order.kind);
  const rows = [];
  const push = (u, type, nodeKey, content) => {
    if (u.name === actorName) return;
    rows.push({ userId: u.id, type, orderId: order.id, nodeKey, content });
  };

  const idx = order.completed
    ? defs.length
    : currentNodeIndex(order);

  if (idx >= defs.length || idx < 0) {
    for (const u of users.filter((u) => ['admin', 'finance'].includes(u.role))) {
      push(
        u,
        'done',
        null,
        order.kind === 'sample'
          ? `${label(order)} 已寄出完结。详情可回看。`
          : `${label(order)} 已发货完结，可去成本里看账。`,
      );
    }
  } else {
    const def = defs[idx];
    const node = order.nodes[idx];
    const stepName = (node?.title || '').trim() || def.name;
    const kindHint = order.kind === 'sample' ? '打样要求' : '订单要求';
    const taskHint = node?.instruction ? `说明：${node.instruction}。` : '';
    for (const u of recipientsForNode(users, node, def)) {
      push(
        u,
        'task',
        def.key,
        `轮到你了：${label(order)} 要做「${stepName}」。${taskHint}请打开详情看${kindHint}。`,
      );
    }
    const nxt = defs[idx + 1];
    const nxtNode = order.nodes[idx + 1];
    if (nxt && nxt.role !== def.role) {
      const nxtName = (nxtNode?.title || '').trim() || nxt.name;
      for (const u of recipientsForNode(users, nxtNode, nxt)) {
        push(
          u,
          'upcoming',
          nxt.key,
          `预告：${label(order)} 做完「${stepName}」后轮到你「${nxtName}」，可先打开详情看要求。`,
        );
      }
    }
  }
  await createRows(prisma, rows);
}

/** 退回：加急通知该环节责任人（优先指定人） */
export async function notifyReturn(prisma, order, targetKey, reason, actorName) {
  const defs = nodeDefsFor(order.kind);
  const def = defs.find((d) => d.key === targetKey);
  if (!def) return;
  const node = order.nodes.find((n) => n.key === targetKey);
  const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
  const rows = recipientsForNode(users, node, def)
    .filter((u) => u.name !== actorName)
    .map((u) => ({
      userId: u.id,
      type: 'task',
      orderId: order.id,
      nodeKey: def.key,
      content: `退回重做：${label(order)} 退回「${def.name}」。原因：${reason}。请打开详情看要求。`,
    }));
  await createRows(prisma, rows);
}

/** 客户变更：通知当前环节责任人、退回目标责任人、老板 */
export async function notifyOrderChange(prisma, order, { summary, action, rewindToKey, actorName }) {
  const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
  const defs = nodeDefsFor(order.kind);
  const seen = new Set();
  const rows = [];
  const push = (u, nodeKey, content) => {
    if (!u || u.name === actorName || seen.has(u.id)) return;
    seen.add(u.id);
    rows.push({ userId: u.id, type: 'task', orderId: order.id, nodeKey, content });
  };

  const stepLabel = (() => {
    if (action === 'rewind' && rewindToKey) {
      const def = defs.find((d) => d.key === rewindToKey);
      const node = order.nodes.find((n) => n.key === rewindToKey);
      return (node?.title || '').trim() || def?.name || rewindToKey;
    }
    return null;
  })();

  const content = action === 'rewind'
    ? `客户变更：${label(order)} 已退回「${stepLabel}」。变更内容：${summary}。请打开详情看最新要求。`
    : `客户变更：${label(order)}。变更内容：${summary}。请打开详情看最新要求，按新的做。`;

  // 当前环节
  const idx = currentNodeIndex(order);
  if (idx >= 0 && idx < defs.length) {
    for (const u of recipientsForNode(users, order.nodes[idx], defs[idx])) {
      push(u, defs[idx].key, content);
    }
  }
  // 退回目标（若与当前不同）
  if (action === 'rewind' && rewindToKey) {
    const def = defs.find((d) => d.key === rewindToKey);
    const node = order.nodes.find((n) => n.key === rewindToKey);
    if (def) {
      for (const u of recipientsForNode(users, node, def)) {
        push(u, def.key, content);
      }
    }
  }
  // 老板
  for (const u of users.filter((x) => x.role === 'admin')) {
    push(u, rewindToKey || null, content);
  }
  await createRows(prisma, rows);
}
