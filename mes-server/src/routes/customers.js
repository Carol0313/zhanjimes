// 客户档案 API：仅老板（admin）可查阅与维护
export default async function customerRoutes(app) {
  const prisma = app.prisma;
  const adminOnly = { preHandler: [app.requireRole(['admin'])] };

  // 列表（含每个客户的订单数与最近下单时间）
  app.get('/api/customers', adminOnly, async () => {
    const customers = await prisma.customer.findMany({ orderBy: { name: 'asc' } });
    const orders = await prisma.order.findMany({ select: { customer: true, createdAt: true } });
    const stat = {};
    for (const o of orders) {
      const s = (stat[o.customer] ||= { count: 0, last: '' });
      s.count += 1;
      const d = o.createdAt.toISOString().slice(0, 10);
      if (d > s.last) s.last = d;
    }
    return {
      customers: customers.map((c) => ({
        ...c,
        orderCount: stat[c.name]?.count ?? 0,
        lastOrderAt: stat[c.name]?.last ?? '',
      })),
    };
  });

  // 新增
  app.post('/api/customers', adminOnly, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.name?.trim()) return reply.code(400).send({ error: '客户名称必填' });
    const exists = await prisma.customer.findUnique({ where: { name: b.name.trim() } });
    if (exists) return reply.code(400).send({ error: '该客户已存在' });
    const customer = await prisma.customer.create({
      data: {
        name: b.name.trim(),
        contact: b.contact || '',
        phone: b.phone || '',
        address: b.address || '',
        invoiceInfo: b.invoiceInfo || '',
        note: b.note || '',
      },
    });
    return { customer };
  });

  // 修改
  app.patch('/api/customers/:id', adminOnly, async (request) => {
    const b = request.body ?? {};
    const customer = await prisma.customer.update({
      where: { id: request.params.id },
      data: {
        name: b.name?.trim() || undefined,
        contact: b.contact !== undefined ? b.contact : undefined,
        phone: b.phone !== undefined ? b.phone : undefined,
        address: b.address !== undefined ? b.address : undefined,
        invoiceInfo: b.invoiceInfo !== undefined ? b.invoiceInfo : undefined,
        note: b.note !== undefined ? b.note : undefined,
      },
    });
    return { customer };
  });

  // 删除
  app.delete('/api/customers/:id', adminOnly, async (request) => {
    await prisma.customer.delete({ where: { id: request.params.id } });
    return { ok: true };
  });
}
