// 订单流转 API：列表/详情/新建/节点完成/跳过/退回/采购登记/收货确认/附件
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream/promises';
import { createWriteStream } from 'fs';
import { nodeDefsFor, currentNodeIndex, currentNodeDef, serializeOrder } from '../nodeDefs.js';
import { notifyFlowAdvance, notifyOrderChange, notifyReturn } from '../notify.js';

const CUT_KEYS = new Set(['diecut', 'sample_make']);
const MAX_FILES = 5;
const MAX_SIZE = 10 * 1024 * 1024;
const ALLOWED_MIME = /^(image\/(jpeg|jpg|png|webp|gif)|video\/(mp4|webm|quicktime))$/i;

const p2 = (n) => String(n).padStart(2, '0');
function dateStr(d) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

async function log(prisma, user, action, orderId, detail) {
  await prisma.operationLog.create({
    data: { userId: user.id, userName: user.name, action, orderId, detail },
  });
}

function canView(user, order) {
  if (['admin', 'director', 'finance'].includes(user.role)) return true;
  if (order.nodes.some((n) => n.assigneeId === user.id || n.assigneeName === user.name)) return true;
  const defs = nodeDefsFor(order.kind);
  return order.nodes.some((n) => defs.find((d) => d.key === n.key)?.role === user.role);
}

function canOperate(user, order) {
  if (['admin', 'director'].includes(user.role)) return true;
  const idx = currentNodeIndex(order);
  if (idx < 0) return false;
  const node = order.nodes[idx];
  if (node?.assigneeId) return node.assigneeId === user.id;
  if (node?.assigneeName) return node.assigneeName === user.name;
  const def = currentNodeDef(order);
  return !!def && def.role === user.role;
}

function needsSampleAssign(order) {
  if (order.kind !== 'sample' || order.completed) return false;
  return order.nodes.some((n) => n.status === 'pending' && !n.assigneeId && !n.assigneeName);
}

export default async function orderRoutes(app) {
  const prisma = app.prisma;
  const uploadRoot = app.uploadRoot;
  const auth = { preHandler: [app.authenticate] };
  const include = {
    nodes: { orderBy: { id: 'asc' } },
    items: true,
    products: { orderBy: { id: 'asc' } },
    files: { orderBy: { createdAt: 'desc' } },
    changes: { orderBy: { createdAt: 'desc' } },
  };

  async function rewindNodes(order, targetKey, reason) {
    const targetIdx = order.nodes.findIndex((n) => n.key === targetKey);
    if (targetIdx < 0) return false;
    for (let i = targetIdx; i < order.nodes.length; i++) {
      await prisma.orderNode.update({
        where: { id: order.nodes[i].id },
        data: i === targetIdx
          ? { status: 'pending', completedAt: null, completedBy: null, returned: true, returnReason: reason }
          : { status: 'pending', completedAt: null, completedBy: null, remark: null, actualQty: null, defectQty: null, defectAction: null },
      });
    }
    await prisma.order.update({ where: { id: order.id }, data: { completed: false } });
    return true;
  }

  // 列表（按角色过滤）
  app.get('/api/orders', auth, async (request) => {
    const orders = await prisma.order.findMany({ include, orderBy: { createdAt: 'desc' } });
    return { orders: orders.filter((o) => canView(request.user, o)).map((o) => serializeOrder(o, request.user)) };
  });

  // 详情
  app.get('/api/orders/:id', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (!canView(request.user, order)) return reply.code(403).send({ error: '无权查看该订单' });
    return { order: serializeOrder(order, request.user) };
  });

  // 删除订单（仅老板；级联删节点/采购/附件等）
  app.delete('/api/orders/:id', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id } });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    await prisma.order.delete({ where: { id: order.id } });
    await log(prisma, request.user, 'delete_order', order.id, `删除订单 ${order.code} ${order.customer} ${order.product}`);
    return { ok: true, id: order.id, code: order.code };
  });

  // 新建订单（仅老板录单）：kind=bulk 大货 | sample 打样
  app.post('/api/orders', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const b = request.body ?? {};
    const kind = b.kind === 'sample' ? 'sample' : 'bulk';
    const defs = nodeDefsFor(kind);
    const requirements = (b.requirements || b.specialReq || '').trim();
    // 产品明细：支持一张订单多个产品；兼容旧版单产品字段
    const products = (b.products || []).filter((p) => p.name?.trim() && Number(p.quantity) > 0);
    if (!b.customer || !b.deadline || (products.length === 0 && (!b.product || !b.quantity))) {
      return reply.code(400).send({ error: '客户、至少一个产品（名称+数量）、交期必填' });
    }
    if (kind === 'sample' && !requirements) {
      return reply.code(400).send({ error: '打样单必须填写要求' });
    }
    // 汇总字段：product=名称拼接、quantity=总数，便于看板/待办等处直接展示
    const productSummary = products.length > 0
      ? products.map((p) => p.name.trim()).join('、')
      : b.product;
    const totalQty = products.length > 0
      ? products.reduce((s, p) => s + Number(p.quantity), 0)
      : Number(b.quantity);
    const year = new Date().getFullYear();
    const prefix = kind === 'sample' ? 'ZY' : 'ZJ';
    const count = await prisma.order.count({ where: { kind } });
    const code = `${prefix}-${year}-${String(count + 1).padStart(3, '0')}`;
    const today = new Date();
    // 打样短流程日期更紧；大货沿用原节奏
    const steps = kind === 'sample'
      ? [0, 1, 3, 4, 5]
      : [0, 2, 4, 6, 9, 11, 12, 13, 15, 16, 17, 18];
    const deadline = new Date(b.deadline + 'T00:00:00');

    const order = await prisma.order.create({
      data: {
        code,
        kind,
        customer: b.customer,
        product: productSummary,
        quantity: totalQty,
        unit: b.unit || '个',
        specs: b.specs || '',
        designStatus: b.designStatus || '客户提供完整稿',
        saleAmount: Number(b.saleAmount) || 0,
        unitPrice: Number(b.unitPrice) || 0,
        specialReq: b.specialReq || requirements,
        requirements,
        deadline: b.deadline,
        createdById: request.user.id,
        createdByName: request.user.name,
        knifeMoldFee: Number(b.knifeMoldFee) || 0,
        freight: Number(b.freight) || 0,
        freightPayer: b.freightPayer || 'zhanji',
        pieceRate: Number(b.pieceRate) || 0,
        products: {
          create: products.map((p) => ({
            name: p.name.trim(),
            boxType: (p.boxType || '').trim(),
            sizeMm: (p.sizeMm || '').trim(),
            quantity: Number(p.quantity),
            unit: p.unit || '个',
            unitPrice: Number(p.unitPrice) || 0,
            specs: p.specs || '',
          })),
        },
        nodes: {
          create: defs.map((def, i) => {
            let planned = dateStr(addDays(today, steps[i] ?? i));
            if (new Date(planned + 'T00:00:00') > deadline) planned = b.deadline;
            const isEntry = i === 0;
            return {
              key: def.key,
              status: isEntry ? 'done' : 'pending',
              plannedDate: planned,
              completedAt: isEntry ? new Date().toISOString() : undefined,
              completedBy: isEntry ? request.user.name : undefined,
              assigneeId: isEntry ? request.user.id : undefined,
              assigneeName: isEntry ? request.user.name : undefined,
            };
          }),
        },
        items: {
          create: (b.materials || []).filter((m) => m.material?.trim()).map((m) => ({
            material: m.material,
            spec: m.spec || '',
            quantity: Number(m.quantity) || 0,
            unit: m.unit || '张',
            expectedDate: dateStr(addDays(today, 5)),
            inStock: !!m.inStock,
            ...(m.inStock ? { status: 'received', receivedAt: new Date().toISOString(), receivedBy: '现货（无需采购）' } : {}),
          })),
        },
      },
      include,
    });
    await log(prisma, request.user, 'create_order', order.id, `新建${kind === 'sample' ? '打样' : '大货'} ${code}`);
    await prisma.customer.upsert({
      where: { name: b.customer.trim() },
      update: {},
      create: { name: b.customer.trim() },
    });
    // 打样：等发起人分配完再通知；大货：按岗位立刻推进
    if (kind !== 'sample') {
      await notifyFlowAdvance(prisma, order, request.user.name);
    }
    return { order: serializeOrder(order, request.user) };
  });

  // 发起人指定各环节责任人 / 计划日 / 任务说明（打样优先；大货也可改）
  app.patch('/api/orders/:id/assign', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (order.completed) return reply.code(400).send({ error: '订单已完结' });
    const list = Array.isArray(request.body?.nodes) ? request.body.nodes : [];
    if (list.length === 0) return reply.code(400).send({ error: '请至少指定一个环节' });

    const users = await prisma.user.findMany({ select: { id: true, name: true, role: true } });
    const byId = Object.fromEntries(users.map((u) => [u.id, u]));
    const wasWaiting = needsSampleAssign(order);

    for (const row of list) {
      const node = order.nodes.find((n) => n.key === row.key);
      if (!node) continue;
      if (node.status === 'done' || node.status === 'skipped') continue; // 已完成的不改责任人
      const data = {};
      if (row.plannedDate != null) data.plannedDate = String(row.plannedDate).slice(0, 10) || null;
      if (row.title !== undefined) data.title = String(row.title || '').trim() || null;
      if (row.instruction !== undefined) data.instruction = String(row.instruction || '').trim() || null;
      // 支持选账号，或直接填姓名（系统外人员也可写上）
      if (row.assigneeId !== undefined || row.assigneeName !== undefined) {
        const name = String(row.assigneeName ?? '').trim();
        if (row.assigneeId) {
          const u = byId[row.assigneeId];
          if (!u) return reply.code(400).send({ error: `找不到人员：${row.key}` });
          data.assigneeId = u.id;
          data.assigneeName = u.name;
        } else if (name) {
          const u = users.find((x) => x.name === name);
          data.assigneeId = u?.id ?? null;
          data.assigneeName = u?.name ?? name;
        } else {
          data.assigneeId = null;
          data.assigneeName = null;
        }
      }
      if (Object.keys(data).length) {
        await prisma.orderNode.update({ where: { id: node.id }, data });
      }
    }

    await log(prisma, request.user, 'assign_nodes', order.id, '指定环节责任人与任务');
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    // 首次分配齐（或仍有未分配也通知当前已指定的人）后推送待办
    if (order.kind === 'sample' || wasWaiting) {
      await notifyFlowAdvance(prisma, updated, request.user.name);
    }
    return { order: serializeOrder(updated, request.user) };
  });

  // 补录/更新订单成本字段（刀模、运费、计件、售价、灰板单价、胶/箱/其他金额）
  app.patch('/api/orders/:id/costs', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    const b = request.body ?? {};
    const data = {};
    if (b.knifeMoldFee != null) data.knifeMoldFee = Number(b.knifeMoldFee) || 0;
    if (b.freight != null) data.freight = Number(b.freight) || 0;
    if (b.freightPayer === 'zhanji' || b.freightPayer === 'customer') data.freightPayer = b.freightPayer;
    if (b.freightVendor != null) data.freightVendor = String(b.freightVendor).trim();
    if (b.pieceRate != null) data.pieceRate = Number(b.pieceRate) || 0;
    if (b.saleAmount != null && ['admin', 'finance'].includes(request.user.role)) {
      data.saleAmount = Number(b.saleAmount) || 0;
    }
    if (b.unitPrice != null && ['admin', 'finance'].includes(request.user.role)) {
      data.unitPrice = Number(b.unitPrice) || 0;
    }
    if (b.greyboardUnitPrice != null) data.greyboardUnitPrice = Number(b.greyboardUnitPrice) || 0;
    if (b.glueAmount != null) data.glueAmount = Number(b.glueAmount) || 0;
    if (b.cartonAmount != null) data.cartonAmount = Number(b.cartonAmount) || 0;
    if (b.otherCostAmount != null) data.otherCostAmount = Number(b.otherCostAmount) || 0;
    if (Object.keys(data).length === 0) {
      return reply.code(400).send({ error: '未提供可更新的成本字段' });
    }
    await prisma.order.update({ where: { id: order.id }, data });
    await log(prisma, request.user, 'update_costs', order.id, `更新成本：${JSON.stringify(data)}`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    return { order: serializeOrder(updated, request.user) };
  });

  // 厂长/老板成本：用量与工时；老板/财务还可顺带写金额
  app.patch('/api/orders/:id/factory-cost', { preHandler: [app.requireRole(['admin', 'director', 'finance'])] }, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    const b = request.body ?? {};
    const data = {};
    const canMoney = ['admin', 'finance'].includes(request.user.role);
    // 厂长、老板可改用量；财务也可改（补录）
    if (b.laborHours != null) data.laborHours = Number(b.laborHours) || 0;
    if (b.glueQty != null) data.glueQty = Number(b.glueQty) || 0;
    if (b.glueUnit != null) data.glueUnit = String(b.glueUnit || '桶').trim() || '桶';
    if (b.cartonQty != null) data.cartonQty = Number(b.cartonQty) || 0;
    if (b.otherCostNote != null) data.otherCostNote = String(b.otherCostNote || '').trim();
    if (canMoney) {
      if (b.greyboardUnitPrice != null) data.greyboardUnitPrice = Number(b.greyboardUnitPrice) || 0;
      if (b.glueAmount != null) data.glueAmount = Number(b.glueAmount) || 0;
      if (b.cartonAmount != null) data.cartonAmount = Number(b.cartonAmount) || 0;
      if (b.otherCostAmount != null) data.otherCostAmount = Number(b.otherCostAmount) || 0;
    }
    if (Object.keys(data).length === 0) {
      return reply.code(400).send({ error: '未提供可更新的成本字段' });
    }
    await prisma.order.update({ where: { id: order.id }, data });
    await log(prisma, request.user, 'factory_cost', order.id, `厂长/成本录入：${JSON.stringify(data)}`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    return { order: serializeOrder(updated, request.user) };
  });

  // 完成当前节点（含报数/外协信息）
  app.post('/api/orders/:id/complete', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (order.completed) return reply.code(400).send({ error: '订单已完结' });
    if (!canOperate(request.user, order)) return reply.code(403).send({ error: '当前环节不由你负责' });

    const defs = nodeDefsFor(order.kind);
    const idx = currentNodeIndex(order);
    const node = order.nodes[idx];
    const def = defs[idx];
    const b = request.body ?? {};

    // 开料（模切/做样品）：李连必须报灰板用量与开料用时
    if (CUT_KEYS.has(node.key)) {
      const gbQty = b.greyboardQty != null ? Number(b.greyboardQty) : node.greyboardQty;
      const mins = b.workMinutes != null ? Number(b.workMinutes) : node.workMinutes;
      if (gbQty == null || !(gbQty > 0)) {
        return reply.code(400).send({ error: '请填写灰板用量（开料）' });
      }
      if (mins == null || !(mins > 0)) {
        return reply.code(400).send({ error: '请填写开料用时（分钟，含模切/开槽）' });
      }
    }

    await prisma.orderNode.update({
      where: { id: node.id },
      data: {
        status: 'done',
        completedAt: new Date().toISOString(),
        completedBy: request.user.name,
        remark: b.remark ?? node.remark,
        actualQty: b.actualQty != null ? Number(b.actualQty) : node.actualQty,
        defectQty: b.defectQty != null ? Number(b.defectQty) : node.defectQty,
        defectAction: b.defectAction ?? node.defectAction,
        vendor: b.vendor ?? node.vendor,
        outsourceFee: b.outsourceFee != null ? Number(b.outsourceFee) : node.outsourceFee,
        expectReturn: b.expectReturn ?? node.expectReturn,
        greyboardQty: b.greyboardQty != null ? Number(b.greyboardQty) : node.greyboardQty,
        greyboardUnit: b.greyboardUnit != null ? String(b.greyboardUnit || '张') : node.greyboardUnit,
        workMinutes: b.workMinutes != null ? Number(b.workMinutes) : node.workMinutes,
      },
    });
    const completed = idx === order.nodes.length - 1;
    if (completed) await prisma.order.update({ where: { id: order.id }, data: { completed: true } });
    const stepLabel = (node.title || '').trim() || def.name;
    await log(prisma, request.user, 'complete_node', order.id, `完成「${stepLabel}」`);

    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyFlowAdvance(prisma, updated, request.user.name);
    return { order: serializeOrder(updated, request.user) };
  });

  // 跳过可环节点（如本单无需烫金/UV）
  app.post('/api/orders/:id/skip', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order || order.completed) return reply.code(400).send({ error: '订单不可操作' });
    if (!canOperate(request.user, order)) return reply.code(403).send({ error: '当前环节不由你负责' });
    const defs = nodeDefsFor(order.kind);
    const idx = currentNodeIndex(order);
    if (!defs[idx].optional) return reply.code(400).send({ error: '该环节不可跳过' });
    await prisma.orderNode.update({
      where: { id: order.nodes[idx].id },
      data: { status: 'skipped', completedAt: new Date().toISOString(), completedBy: request.user.name },
    });
    await log(prisma, request.user, 'skip_node', order.id, `跳过「${defs[idx].name}」`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyFlowAdvance(prisma, updated, request.user.name);
    return { order: serializeOrder(updated, request.user) };
  });

  // 退回到上一环节
  app.post('/api/orders/:id/return', auth, async (request, reply) => {
    const { targetKey, reason } = request.body ?? {};
    if (!targetKey || !reason?.trim()) return reply.code(400).send({ error: '退回环节和原因必填' });
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (!canOperate(request.user, order)) return reply.code(403).send({ error: '无权退回' });
    const targetIdx = order.nodes.findIndex((n) => n.key === targetKey);
    if (targetIdx < 0) return reply.code(400).send({ error: '目标环节不存在' });
    await rewindNodes(order, targetKey, reason);
    const defs = nodeDefsFor(order.kind);
    const targetName = defs.find((d) => d.key === targetKey)?.name
      || order.nodes[targetIdx]?.key
      || targetKey;
    await log(prisma, request.user, 'return_node', order.id, `退回到「${targetName}」：${reason}`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyReturn(prisma, updated, targetKey, reason, request.user.name);
    return { order: serializeOrder(updated, request.user) };
  });

  // 客户变更：老板/厂长登记；必须选「只通知」或「退回某环」
  app.post('/api/orders/:id/changes', { preHandler: [app.requireRole(['admin', 'director'])] }, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (order.completed) return reply.code(400).send({ error: '订单已完结，不能再记变更' });

    const b = request.body ?? {};
    const summary = String(b.summary || '').trim();
    const action = b.action === 'rewind' ? 'rewind' : b.action === 'notify' ? 'notify' : '';
    if (!summary) return reply.code(400).send({ error: '请写清楚变了什么' });
    if (!action) return reply.code(400).send({ error: '请选择处理方式：只通知或退回某一环' });
    if (action === 'rewind' && !b.rewindToKey) {
      return reply.code(400).send({ error: '退回时请选择退到哪一环' });
    }
    if (action === 'rewind' && !order.nodes.some((n) => n.key === b.rewindToKey)) {
      return reply.code(400).send({ error: '退回目标环节不存在' });
    }

    const appendReq = b.appendRequirements !== false; // 默认追加到要求
    const orderPatch = {};
    if (appendReq) {
      const stamp = dateStr(new Date());
      const line = `【客户变更 ${stamp} · ${request.user.name}】${summary}`;
      const prev = (order.requirements || order.specialReq || '').trim();
      orderPatch.requirements = prev ? `${prev}\n\n${line}` : line;
      orderPatch.specialReq = orderPatch.requirements;
    }
    if (b.deadline && String(b.deadline).trim()) {
      orderPatch.deadline = String(b.deadline).slice(0, 10);
    }

    const product = b.product && typeof b.product === 'object' ? b.product : null;
    if (product?.name?.trim() && Number(product.quantity) > 0) {
      await prisma.orderProduct.create({
        data: {
          orderId: order.id,
          name: product.name.trim(),
          boxType: (product.boxType || '').trim(),
          sizeMm: (product.sizeMm || '').trim(),
          quantity: Number(product.quantity),
          unit: product.unit || '个',
          unitPrice: Number(product.unitPrice) || 0,
          specs: product.specs || '',
        },
      });
      const products = await prisma.orderProduct.findMany({ where: { orderId: order.id } });
      orderPatch.product = products.map((p) => p.name).join('、');
      orderPatch.quantity = Math.round(products.reduce((s, p) => s + p.quantity, 0));
    }

    const material = b.material && typeof b.material === 'object' ? b.material : null;
    if (material?.material?.trim() && Number(material.quantity) > 0) {
      await prisma.purchaseItem.create({
        data: {
          orderId: order.id,
          material: material.material.trim(),
          spec: material.spec || '',
          quantity: Number(material.quantity) || 0,
          unit: material.unit || '张',
          expectedDate: material.expectedDate || order.deadline || '',
        },
      });
    }

    if (Object.keys(orderPatch).length) {
      await prisma.order.update({ where: { id: order.id }, data: orderPatch });
    }

    await prisma.orderChange.create({
      data: {
        orderId: order.id,
        summary,
        action,
        rewindToKey: action === 'rewind' ? b.rewindToKey : null,
        createdById: request.user.id,
        createdByName: request.user.name,
      },
    });

    if (action === 'rewind') {
      const fresh = await prisma.order.findUnique({ where: { id: order.id }, include });
      await rewindNodes(fresh, b.rewindToKey, `客户变更：${summary}`);
    }

    await log(
      prisma,
      request.user,
      'order_change',
      order.id,
      action === 'rewind'
        ? `客户变更（退回 ${b.rewindToKey}）：${summary}`
        : `客户变更（只通知）：${summary}`,
    );

    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyOrderChange(prisma, updated, {
      summary,
      action,
      rewindToKey: action === 'rewind' ? b.rewindToKey : null,
      actorName: request.user.name,
    });
    if (action === 'rewind') {
      await notifyFlowAdvance(prisma, updated, request.user.name);
    }
    return { order: serializeOrder(updated, request.user) };
  });

  // 追加采购项（老板/财务；厂长可加配件用量）
  app.post('/api/orders/:id/items', { preHandler: [app.requireRole(['admin', 'finance', 'director'])] }, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.material?.trim() || !b.quantity) return reply.code(400).send({ error: '材料名称和数量必填' });
    const category = ['accessory', 'greyboard', 'material'].includes(b.category) ? b.category : 'material';
    if (request.user.role === 'director' && category !== 'accessory') {
      return reply.code(403).send({ error: '厂长仅可追加配件；材料请老板或财务录' });
    }
    const order = await prisma.order.findUnique({ where: { id: request.params.id } });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    const inStock = !!b.inStock;
    await prisma.purchaseItem.create({
      data: {
        orderId: order.id,
        material: b.material.trim(),
        spec: b.spec || '',
        quantity: Number(b.quantity) || 0,
        unit: b.unit || (category === 'accessory' ? '个' : '张'),
        expectedDate: b.expectedDate || '',
        category,
        inStock,
        ...(inStock ? { status: 'received', receivedAt: new Date().toISOString(), receivedBy: '现货（无需采购）' } : {}),
      },
    });
    await log(prisma, request.user, 'add_purchase_item', order.id, `追加采购项 ${b.material.trim()} ×${b.quantity}`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    return { order: serializeOrder(updated, request.user) };
  });

  // 公共采购项列表（胶水/电池/磁铁等，不归订单；采购/仓管/厂长可见）
  app.get('/api/purchase-items/public', { preHandler: [app.requireRole(['admin', 'finance', 'warehouse', 'director'])] }, async (request) => {
    const items = await prisma.purchaseItem.findMany({ where: { orderId: null }, orderBy: { id: 'desc' } });
    const canSeePrice = ['admin', 'finance'].includes(request.user.role);
    return { items: items.map((pi) => (canSeePrice ? pi : { ...pi, price: null, supplier: pi.supplier ? '***' : '' })) };
  });

  // 新增公共采购项（老板/财务）
  app.post('/api/purchase-items/public', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.material?.trim() || !b.quantity) return reply.code(400).send({ error: '材料名称和数量必填' });
    const inStock = !!b.inStock;
    const item = await prisma.purchaseItem.create({
      data: {
        orderId: null,
        material: b.material.trim(),
        spec: b.spec || '',
        quantity: Number(b.quantity) || 0,
        unit: b.unit || '件',
        expectedDate: b.expectedDate || '',
        inStock,
        ...(inStock ? { status: 'received', receivedAt: new Date().toISOString(), receivedBy: '现货（无需采购）' } : {}),
      },
    });
    await log(prisma, request.user, 'add_public_item', null, `新增公共采购 ${item.material} ×${item.quantity}`);
    return { item };
  });

  // 公共采购项登记供应商/单价（老板/财务）
  app.patch('/api/purchase-items/:itemId', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request) => {
    const b = request.body ?? {};
    const item = await prisma.purchaseItem.update({
      where: { id: request.params.itemId },
      data: {
        supplier: b.supplier,
        price: b.price != null ? Number(b.price) : undefined,
        expectedDate: b.expectedDate,
        status: b.supplier?.trim() ? 'purchased' : undefined,
      },
    });
    await log(prisma, request.user, 'purchase_register', null, `登记采购 ${item.material}`);
    return { item };
  });

  // 公共采购项收货（仓管/老板）
  app.post('/api/purchase-items/:itemId/receive', { preHandler: [app.requireRole(['admin', 'warehouse'])] }, async (request) => {
    const item = await prisma.purchaseItem.update({
      where: { id: request.params.itemId },
      data: { status: 'received', receivedAt: new Date().toISOString(), receivedBy: request.user.name },
    });
    await log(prisma, request.user, 'receive_item', null, `收货 ${item.material}`);
    return { item };
  });

  // 删除公共采购项（老板）
  app.delete('/api/purchase-items/:itemId', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const item = await prisma.purchaseItem.findUnique({ where: { id: request.params.itemId } });
    if (!item) return reply.code(404).send({ error: '采购项不存在' });
    if (item.orderId) return reply.code(400).send({ error: '订单采购项请用订单下的删除接口' });
    await prisma.purchaseItem.delete({ where: { id: item.id } });
    await log(prisma, request.user, 'delete_public_item', null, `删除公共采购 ${item.material}`);
    return { ok: true };
  });

  // 删除订单采购项（老板）
  app.delete('/api/orders/:id/items/:itemId', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const item = await prisma.purchaseItem.findFirst({
      where: { id: request.params.itemId, orderId: request.params.id },
    });
    if (!item) return reply.code(404).send({ error: '采购项不存在' });
    await prisma.purchaseItem.delete({ where: { id: item.id } });
    await log(prisma, request.user, 'delete_purchase_item', request.params.id, `删除采购项 ${item.material}`);
    const updated = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    return { order: serializeOrder(updated, request.user) };
  });

  // 采购登记（老板/财务）
  app.patch('/api/orders/:id/items/:itemId', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const b = request.body ?? {};
    const existing = await prisma.purchaseItem.findFirst({
      where: { id: request.params.itemId, orderId: request.params.id },
    });
    if (!existing) return reply.code(404).send({ error: '采购项不存在' });
    const supplier = b.supplier != null ? String(b.supplier).trim() : existing.supplier;
    const item = await prisma.purchaseItem.update({
      where: { id: existing.id },
      data: {
        supplier,
        price: b.price != null ? Number(b.price) : undefined,
        expectedDate: b.expectedDate != null ? String(b.expectedDate) : undefined,
        status: supplier ? 'purchased' : 'pending',
      },
    });
    await log(prisma, request.user, 'purchase_register', request.params.id, `登记采购 ${item.material} → ${supplier || '未指定'} ¥${item.price}`);
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    return { item, order: serializeOrder(order, request.user) };
  });

  // 收货确认（仓管/老板）
  app.post('/api/orders/:id/items/:itemId/receive', { preHandler: [app.requireRole(['admin', 'warehouse'])] }, async (request, reply) => {
    const item = await prisma.purchaseItem.update({
      where: { id: request.params.itemId },
      data: { status: 'received', receivedAt: new Date().toISOString(), receivedBy: request.user.name },
    });
    await log(prisma, request.user, 'receive_item', request.params.id, `收货 ${item.material}`);
    return { item };
  });

  // 拍照收货确认：批量把采购项标为已收，并可附送货单照片
  app.post('/api/receive/confirm', { preHandler: [app.requireRole(['admin', 'warehouse'])] }, async (request, reply) => {
    const { items, note } = request.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      return reply.code(400).send({ error: '请至少确认一项收货' });
    }
    const now = new Date().toISOString();
    const done = [];
    for (const row of items) {
      if (!row?.itemId) continue;
      const item = await prisma.purchaseItem.findUnique({ where: { id: row.itemId } });
      if (!item) continue;
      const updated = await prisma.purchaseItem.update({
        where: { id: item.id },
        data: {
          status: 'received',
          receivedAt: now,
          receivedBy: request.user.name,
          ...(row.quantity != null && Number(row.quantity) > 0 ? { quantity: Number(row.quantity) } : {}),
        },
      });
      done.push(updated);
      await log(
        prisma,
        request.user,
        'receive_item',
        item.orderId || null,
        `拍照收货 ${item.material}${note ? `；${note}` : ''}`,
      );
    }
    if (!done.length) return reply.code(400).send({ error: '没有可确认的收货项' });
    return { ok: true, count: done.length, items: done };
  });

  // 上传附件：图片/视频，每次最多 5 个，单文件 ≤10MB
  app.post('/api/orders/:id/files', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id } });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (!canView(request.user, { ...order, nodes: await prisma.orderNode.findMany({ where: { orderId: order.id } }) })) {
      return reply.code(403).send({ error: '无权查看该订单' });
    }

    const dir = path.join(uploadRoot, 'orders', order.id);
    fs.mkdirSync(dir, { recursive: true });

    const saved = [];
    const parts = request.parts();
    let nodeKey = null;
    let kind = 'other';
    let count = 0;

    for await (const part of parts) {
      if (part.type === 'field') {
        if (part.fieldname === 'nodeKey') nodeKey = String(part.value || '') || null;
        if (part.fieldname === 'kind') kind = String(part.value || 'other') || 'other';
        continue;
      }
      if (part.type !== 'file') continue;
      count += 1;
      if (count > MAX_FILES) {
        part.file.resume();
        return reply.code(400).send({ error: `一次最多上传 ${MAX_FILES} 个文件` });
      }
      const mime = part.mimetype || '';
      if (!ALLOWED_MIME.test(mime)) {
        part.file.resume();
        return reply.code(400).send({ error: `不支持的文件类型：${part.filename || mime}（仅图片/视频）` });
      }
      const ext = path.extname(part.filename || '').toLowerCase() || (mime.startsWith('video/') ? '.mp4' : '.jpg');
      const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov'].includes(ext) ? ext : (mime.startsWith('video/') ? '.mp4' : '.jpg');
      const fname = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${safeExt}`;
      const abs = path.join(dir, fname);
      const rel = path.posix.join('orders', order.id, fname);

      await pipeline(part.file, createWriteStream(abs));
      if (part.file.truncated) {
        try { fs.unlinkSync(abs); } catch { /* ignore */ }
        return reply.code(400).send({ error: `文件超过 10MB：${part.filename}` });
      }
      const size = fs.statSync(abs).size;
      if (size > MAX_SIZE) {
        try { fs.unlinkSync(abs); } catch { /* ignore */ }
        return reply.code(400).send({ error: `文件超过 10MB：${part.filename}` });
      }

      const rec = await prisma.fileRec.create({
        data: {
          orderId: order.id,
          nodeKey,
          kind: nodeKey ? 'node' : kind,
          path: rel.replace(/\\/g, '/'),
          name: part.filename || fname,
          mime,
          size,
          uploadedBy: request.user.name,
        },
      });
      saved.push(rec);
    }

    if (!saved.length) return reply.code(400).send({ error: '请选择图片或视频上传' });
    await log(prisma, request.user, 'upload_files', order.id, `上传 ${saved.length} 个附件`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    return { files: saved, order: serializeOrder(updated, request.user) };
  });

  // 删除附件（上传者或老板）
  app.delete('/api/orders/:id/files/:fileId', auth, async (request, reply) => {
    const file = await prisma.fileRec.findUnique({ where: { id: request.params.fileId } });
    if (!file || file.orderId !== request.params.id) return reply.code(404).send({ error: '附件不存在' });
    if (file.uploadedBy !== request.user.name && request.user.role !== 'admin') {
      return reply.code(403).send({ error: '只能删除自己上传的附件' });
    }
    const abs = path.join(uploadRoot, file.path);
    try { fs.unlinkSync(abs); } catch { /* ignore */ }
    await prisma.fileRec.delete({ where: { id: file.id } });
    await log(prisma, request.user, 'delete_file', file.orderId, `删除附件 ${file.name}`);
    const updated = await prisma.order.findUnique({ where: { id: file.orderId }, include });
    return { order: serializeOrder(updated, request.user) };
  });
}
