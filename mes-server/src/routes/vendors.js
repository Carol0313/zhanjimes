// 协作厂/供应商档案 API：全员可读，仅 admin 可维护
export default async function vendorRoutes(app) {
  const prisma = app.prisma;
  const auth = { preHandler: [app.authenticate] };
  const adminOnly = { preHandler: [app.requireRole(['admin'])] };

  // 列表（全员可见，用于下拉选择）
  app.get('/api/vendors', auth, async () => {
    const vendors = await prisma.vendor.findMany({ orderBy: [{ type: 'asc' }, { name: 'asc' }] });
    return { vendors };
  });

  // 新增
  app.post('/api/vendors', adminOnly, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.name?.trim() || !b.type) return reply.code(400).send({ error: '名称和类型必填' });
    const exists = await prisma.vendor.findUnique({ where: { name: b.name.trim() } });
    if (exists) return reply.code(400).send({ error: '同名供应商已存在' });
    const vendor = await prisma.vendor.create({
      data: { name: b.name.trim(), type: b.type, contact: b.contact || '', note: b.note || '' },
    });
    return { vendor };
  });

  // 修改
  app.patch('/api/vendors/:id', adminOnly, async (request, reply) => {
    const b = request.body ?? {};
    const vendor = await prisma.vendor.update({
      where: { id: request.params.id },
      data: {
        name: b.name?.trim() || undefined,
        type: b.type || undefined,
        contact: b.contact !== undefined ? b.contact : undefined,
        note: b.note !== undefined ? b.note : undefined,
      },
    });
    return { vendor };
  });

  // 删除
  app.delete('/api/vendors/:id', adminOnly, async (request) => {
    await prisma.vendor.delete({ where: { id: request.params.id } });
    return { ok: true };
  });
}
