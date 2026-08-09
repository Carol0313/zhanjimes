// 订单流转 API：列表/详情/新建/节点完成/跳过/退回/采购登记/收货确认
import { NODE_DEFS, currentNodeIndex, currentNodeDef, serializeOrder } from '../nodeDefs.js';
import { notifyFlowAdvance, notifyReturn } from '../notify.js';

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
  return order.nodes.some((n) => NODE_DEFS.find((d) => d.key === n.key)?.role === user.role);
}

function canOperate(user, order) {
  if (['admin', 'director'].includes(user.role)) return true;
  const def = currentNodeDef(order);
  return !!def && def.role === user.role;
}

export default async function orderRoutes(app) {
  const prisma = app.prisma;
  const auth = { preHandler: [app.authenticate] };
  const include = { nodes: { orderBy: { id: 'asc' } }, items: true, products: { orderBy: { id: 'asc' } } };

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

  // 新建订单（仅老板录单）
  app.post('/api/orders', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
    const b = request.body ?? {};
    // 产品明细：支持一张订单多个产品；兼容旧版单产品字段
    const products = (b.products || []).filter((p) => p.name?.trim() && Number(p.quantity) > 0);
    if (!b.customer || !b.deadline || (products.length === 0 && (!b.product || !b.quantity))) {
      return reply.code(400).send({ error: '客户、至少一个产品（名称+数量）、交期必填' });
    }
    // 汇总字段：product=名称拼接、quantity=总数，便于看板/待办等处直接展示
    const productSummary = products.length > 0
      ? products.map((p) => p.name.trim()).join('、')
      : b.product;
    const totalQty = products.length > 0
      ? products.reduce((s, p) => s + Number(p.quantity), 0)
      : Number(b.quantity);
    const year = new Date().getFullYear();
    const count = await prisma.order.count();
    const code = `ZJ-${year}-${String(count + 1).padStart(3, '0')}`;
    const today = new Date();
    const steps = [0, 2, 4, 6, 9, 11, 12, 13, 15, 16, 17, 18];
    const deadline = new Date(b.deadline + 'T00:00:00');

    const order = await prisma.order.create({
      data: {
        code,
        customer: b.customer,
        product: productSummary,
        quantity: totalQty,
        unit: b.unit || '个',
        specs: b.specs || '',
        designStatus: b.designStatus || '客户提供完整稿',
        saleAmount: Number(b.saleAmount) || 0,
        unitPrice: Number(b.unitPrice) || 0,
        specialReq: b.specialReq || '',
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
            quantity: Number(p.quantity),
            unit: p.unit || '个',
            unitPrice: Number(p.unitPrice) || 0,
            specs: p.specs || '',
          })),
        },
        nodes: {
          create: NODE_DEFS.map((def, i) => {
            let planned = dateStr(addDays(today, steps[i]));
            if (new Date(planned + 'T00:00:00') > deadline) planned = b.deadline;
            return {
              key: def.key,
              status: i === 0 ? 'done' : 'pending',
              plannedDate: planned,
              completedAt: i === 0 ? new Date().toISOString() : undefined,
              completedBy: i === 0 ? request.user.name : undefined,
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
            // 现货材料无需采购收货，直接标记到位
            ...(m.inStock ? { status: 'received', receivedAt: new Date().toISOString(), receivedBy: '现货（无需采购）' } : {}),
          })),
        },
      },
      include,
    });
    await log(prisma, request.user, 'create_order', order.id, `新建订单 ${code}`);
    // 新客户自动建档（已存在则跳过）
    await prisma.customer.upsert({
      where: { name: b.customer.trim() },
      update: {},
      create: { name: b.customer.trim() },
    });
    await notifyFlowAdvance(prisma, order, request.user.name);
    return { order: serializeOrder(order, request.user) };
  });

  // 完成当前节点（含报数/外协信息）
  app.post('/api/orders/:id/complete', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    if (order.completed) return reply.code(400).send({ error: '订单已完结' });
    if (!canOperate(request.user, order)) return reply.code(403).send({ error: '当前环节不由你负责' });

    const idx = currentNodeIndex(order);
    const node = order.nodes[idx];
    const def = NODE_DEFS[idx];
    const b = request.body ?? {};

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
      },
    });
    const completed = idx === order.nodes.length - 1;
    if (completed) await prisma.order.update({ where: { id: order.id }, data: { completed: true } });
    await log(prisma, request.user, 'complete_node', order.id, `完成「${def.name}」`);

    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyFlowAdvance(prisma, updated, request.user.name);
    return { order: serializeOrder(updated, request.user) };
  });

  // 跳过可环节点（如本单无需烫金/UV）
  app.post('/api/orders/:id/skip', auth, async (request, reply) => {
    const order = await prisma.order.findUnique({ where: { id: request.params.id }, include });
    if (!order || order.completed) return reply.code(400).send({ error: '订单不可操作' });
    if (!canOperate(request.user, order)) return reply.code(403).send({ error: '当前环节不由你负责' });
    const idx = currentNodeIndex(order);
    if (!NODE_DEFS[idx].optional) return reply.code(400).send({ error: '该环节不可跳过' });
    await prisma.orderNode.update({
      where: { id: order.nodes[idx].id },
      data: { status: 'skipped', completedAt: new Date().toISOString(), completedBy: request.user.name },
    });
    await log(prisma, request.user, 'skip_node', order.id, `跳过「${NODE_DEFS[idx].name}」`);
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

    for (let i = targetIdx; i < order.nodes.length; i++) {
      await prisma.orderNode.update({
        where: { id: order.nodes[i].id },
        data: i === targetIdx
          ? { status: 'pending', completedAt: null, completedBy: null, returned: true, returnReason: reason }
          : { status: 'pending', completedAt: null, completedBy: null, remark: null, actualQty: null, defectQty: null, defectAction: null },
      });
    }
    await prisma.order.update({ where: { id: order.id }, data: { completed: false } });
    await log(prisma, request.user, 'return_node', order.id, `退回到「${NODE_DEFS[targetIdx].name}」：${reason}`);
    const updated = await prisma.order.findUnique({ where: { id: order.id }, include });
    await notifyReturn(prisma, updated, targetKey, reason, request.user.name);
    return { order: serializeOrder(updated, request.user) };
  });

  // 追加采购项（老板/财务）：下单后补录材料，如临时加买的纸、辅料
  app.post('/api/orders/:id/items', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.material?.trim() || !b.quantity) return reply.code(400).send({ error: '材料名称和数量必填' });
    const order = await prisma.order.findUnique({ where: { id: request.params.id } });
    if (!order) return reply.code(404).send({ error: '订单不存在' });
    const inStock = !!b.inStock;
    await prisma.purchaseItem.create({
      data: {
        orderId: order.id,
        material: b.material.trim(),
        spec: b.spec || '',
        quantity: Number(b.quantity) || 0,
        unit: b.unit || '张',
        expectedDate: b.expectedDate || '',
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

  // 采购登记（老板/财务）
  app.patch('/api/orders/:id/items/:itemId', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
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
    await log(prisma, request.user, 'purchase_register', request.params.id, `登记采购 ${item.material}`);
    return { item };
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
}
