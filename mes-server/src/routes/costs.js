// 成本模块 API：公共成本、对账单
export default async function costRoutes(app) {
  const prisma = app.prisma;

  // 公共成本：老板/财务/厂长可查看
  app.get('/api/public-costs', { preHandler: [app.requireRole(['admin', 'finance', 'director'])] }, async () => {
    const rows = await prisma.publicCost.findMany({ orderBy: { month: 'asc' } });
    return { publicCosts: rows };
  });

  // 公共成本录入/更新（老板/财务）
  app.post('/api/public-costs', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.month) return reply.code(400).send({ error: '月份必填' });
    const row = await prisma.publicCost.upsert({
      where: { month: b.month },
      update: {
        rent: Number(b.rent) || 0,
        utilities: Number(b.utilities) || 0,
        depreciation: Number(b.depreciation) || 0,
        salaries: Number(b.salaries) || 0,
        supplies: Number(b.supplies) || 0,
      },
      create: {
        month: b.month,
        rent: Number(b.rent) || 0,
        utilities: Number(b.utilities) || 0,
        depreciation: Number(b.depreciation) || 0,
        salaries: Number(b.salaries) || 0,
        supplies: Number(b.supplies) || 0,
      },
    });
    await prisma.operationLog.create({
      data: { userId: request.user.id, userName: request.user.name, action: 'save_public_cost', detail: `录入${b.month}公共成本` },
    });
    return { publicCost: row };
  });

  // 对账单列表（老板/财务/厂长）
  app.get('/api/statements', { preHandler: [app.requireRole(['admin', 'finance', 'director'])] }, async () => {
    const rows = await prisma.statement.findMany({ orderBy: { month: 'asc' } });
    return { statements: rows };
  });

  // 录入对账单（老板/财务）
  app.post('/api/statements', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request, reply) => {
    const b = request.body ?? {};
    if (!b.vendor?.trim() || !b.month || b.statementAmount == null) {
      return reply.code(400).send({ error: '协作厂、月份、金额必填' });
    }
    const row = await prisma.statement.create({
      data: {
        vendor: b.vendor.trim(),
        month: b.month,
        statementAmount: Number(b.statementAmount),
        createdBy: request.user.name,
      },
    });
    return { statement: row };
  });

  // 删除对账单（老板/财务）
  app.delete('/api/statements/:id', { preHandler: [app.requireRole(['admin', 'finance'])] }, async (request) => {
    await prisma.statement.delete({ where: { id: request.params.id } });
    return { ok: true };
  });
}
