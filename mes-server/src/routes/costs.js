// 成本模块 API：公共成本、旧对账单、供应商账单自动对账
import {
  applyAcceptTheirs,
  autoMatchLines,
  billTotals,
  buildVendorLedger,
  markSystemReconciled,
  parsePasteText,
  searchSettleOrders,
  settleLineToTarget,
} from '../reconcile.js';

const VIEW = ['admin', 'finance', 'director'];
const EDIT = ['admin', 'finance'];

function includeBill() {
  return { lines: { orderBy: { sortOrder: 'asc' } } };
}

async function loadVendorMeta(prisma, vendorId, vendorName) {
  if (vendorId) {
    const v = await prisma.vendor.findUnique({ where: { id: vendorId } });
    if (v) return v;
  }
  if (vendorName) {
    return prisma.vendor.findFirst({ where: { name: vendorName } });
  }
  return null;
}

export default async function costRoutes(app) {
  const prisma = app.prisma;

  // 公共成本：老板/财务/厂长可查看
  app.get('/api/public-costs', { preHandler: [app.requireRole(VIEW)] }, async () => {
    const rows = await prisma.publicCost.findMany({ orderBy: { month: 'asc' } });
    return { publicCosts: rows };
  });

  app.post('/api/public-costs', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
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

  app.delete('/api/public-costs/:month', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const month = decodeURIComponent(request.params.month);
    const row = await prisma.publicCost.findUnique({ where: { month } });
    if (!row) return reply.code(404).send({ error: '该月公共成本不存在' });
    await prisma.publicCost.delete({ where: { month } });
    await prisma.operationLog.create({
      data: { userId: request.user.id, userName: request.user.name, action: 'delete_public_cost', detail: `删除${month}公共成本` },
    });
    return { ok: true };
  });

  // ---------- 旧对账单（兼容） ----------
  app.get('/api/statements', { preHandler: [app.requireRole(VIEW)] }, async () => {
    const rows = await prisma.statement.findMany({ orderBy: { month: 'asc' } });
    return { statements: rows };
  });

  app.post('/api/statements', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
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

  app.delete('/api/statements/:id', { preHandler: [app.requireRole(EDIT)] }, async (request) => {
    await prisma.statement.delete({ where: { id: request.params.id } });
    return { ok: true };
  });

  // ---------- 系统应付明细 ----------
  app.get('/api/vendor-ledger', { preHandler: [app.requireRole(VIEW)] }, async (request, reply) => {
    const q = request.query ?? {};
    const vendorName = String(q.vendor || q.vendorName || '').trim();
    const periodStart = String(q.from || q.periodStart || '').slice(0, 10);
    const periodEnd = String(q.to || q.periodEnd || '').slice(0, 10);
    if (!vendorName || !periodStart || !periodEnd) {
      return reply.code(400).send({ error: '需要 vendor、from、to' });
    }
    const vendor = await loadVendorMeta(prisma, q.vendorId, vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: vendor?.name || vendorName,
      aliases: vendor?.aliases || '',
      periodStart,
      periodEnd,
    });
    const systemTotal = ledger.reduce((s, r) => s + r.amount, 0);
    return { ledger, systemTotal, vendor: vendor || { name: vendorName } };
  });

  // ---------- 账期提醒 ----------
  app.get('/api/vendor-bill-reminders', { preHandler: [app.requireRole(VIEW)] }, async () => {
    const vendors = await prisma.vendor.findMany({ where: { paymentDays: { gt: 0 } } });
    const bills = await prisma.vendorBill.findMany({
      where: { status: 'confirmed' },
      orderBy: { confirmedAt: 'desc' },
    });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const reminders = [];

    for (const v of vendors) {
      const last = bills.find((b) => b.vendorId === v.id || b.vendorName === v.name);
      if (!last) {
        reminders.push({
          vendorId: v.id,
          vendorName: v.name,
          type: v.type,
          paymentDays: v.paymentDays,
          kind: 'no_bill',
          message: `${v.name} 已设账期 ${v.paymentDays} 天，尚未有已确认对账单`,
          dueDate: null,
          daysLeft: null,
        });
        continue;
      }
      const end = new Date(last.periodEnd + 'T00:00:00');
      const due = new Date(end);
      due.setDate(due.getDate() + v.paymentDays);
      const daysLeft = Math.ceil((due - today) / 86400000);
      if (daysLeft <= 14) {
        reminders.push({
          vendorId: v.id,
          vendorName: v.name,
          type: v.type,
          paymentDays: v.paymentDays,
          kind: daysLeft < 0 ? 'overdue' : 'upcoming',
          message: daysLeft < 0
            ? `${v.name} 账期已过 ${-daysLeft} 天（账期截止 ${due.toISOString().slice(0, 10)}）`
            : `${v.name} 账期还有 ${daysLeft} 天到期（${due.toISOString().slice(0, 10)}）`,
          dueDate: due.toISOString().slice(0, 10),
          daysLeft,
          lastPeriodEnd: last.periodEnd,
          lastBillId: last.id,
        });
      }
    }
    reminders.sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));
    return { reminders };
  });

  // ---------- 供应商账单 ----------
  app.get('/api/vendor-bills', { preHandler: [app.requireRole(VIEW)] }, async () => {
    const bills = await prisma.vendorBill.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { lines: true } } },
    });
    return {
      bills: bills.map((b) => ({
        ...b,
        lineCount: b._count.lines,
        _count: undefined,
      })),
    };
  });

  app.get('/api/vendor-bills/:id', { preHandler: [app.requireRole(VIEW)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({
      where: { id: request.params.id },
      include: includeBill(),
    });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    const vendor = await loadVendorMeta(prisma, bill.vendorId, bill.vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: bill.vendorName,
      aliases: vendor?.aliases || '',
      periodStart: bill.periodStart,
      periodEnd: bill.periodEnd,
    });
    return { bill, ledger, vendor };
  });

  app.post('/api/vendor-bills', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const b = request.body ?? {};
    const vendorName = String(b.vendorName || '').trim();
    const periodStart = String(b.periodStart || '').slice(0, 10);
    const periodEnd = String(b.periodEnd || '').slice(0, 10);
    if (!vendorName || !periodStart || !periodEnd) {
      return reply.code(400).send({ error: '合作方、账期起止必填' });
    }
    if (periodEnd < periodStart) return reply.code(400).send({ error: '账期结束不能早于开始' });

    const vendor = await loadVendorMeta(prisma, b.vendorId, vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: vendor?.name || vendorName,
      aliases: vendor?.aliases || '',
      periodStart,
      periodEnd,
    });
    const systemTotal = ledger.reduce((s, r) => s + r.amount, 0);
    const statementTotal = b.statementTotal != null ? Number(b.statementTotal) || 0 : 0;

    const bill = await prisma.vendorBill.create({
      data: {
        vendorId: vendor?.id || b.vendorId || null,
        vendorName: vendor?.name || vendorName,
        periodStart,
        periodEnd,
        statementTotal,
        systemTotal,
        status: 'draft',
        source: b.source || 'manual',
        note: b.note || '',
        createdBy: request.user.name,
      },
      include: includeBill(),
    });

    await prisma.operationLog.create({
      data: {
        userId: request.user.id,
        userName: request.user.name,
        action: 'create_vendor_bill',
        detail: `新建对账 ${bill.vendorName} ${periodStart}~${periodEnd}`,
      },
    });
    return { bill, ledger };
  });

  app.patch('/api/vendor-bills/:id', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认账单不可改，请先撤销确认' });
    const b = request.body ?? {};
    const data = {};
    if (b.statementTotal != null) data.statementTotal = Number(b.statementTotal) || 0;
    if (b.note != null) data.note = String(b.note);
    if (b.periodStart) data.periodStart = String(b.periodStart).slice(0, 10);
    if (b.periodEnd) data.periodEnd = String(b.periodEnd).slice(0, 10);
    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data,
      include: includeBill(),
    });
    return { bill: updated };
  });

  app.delete('/api/vendor-bills/:id', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    // 清除本账单打的对账标记
    await prisma.orderNode.updateMany({
      where: { reconciledBillId: bill.id },
      data: { reconciledBillId: null, reconciledAt: null },
    });
    await prisma.purchaseItem.updateMany({
      where: { reconciledBillId: bill.id },
      data: { reconciledBillId: null, reconciledAt: null },
    });
    await prisma.order.updateMany({
      where: { freightReconciledBillId: bill.id },
      data: { freightReconciledBillId: null, freightReconciledAt: null },
    });
    await prisma.vendorBill.delete({ where: { id: bill.id } });
    return { ok: true };
  });

  // 删除账单中的一行明细
  app.delete('/api/vendor-bills/:id/lines/:lineId', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认账单请先撤销确认再删行' });
    const line = await prisma.vendorBillLine.findFirst({
      where: { id: request.params.lineId, billId: bill.id },
    });
    if (!line) return reply.code(404).send({ error: '明细不存在' });
    await prisma.vendorBillLine.delete({ where: { id: line.id } });
    const fresh = await prisma.vendorBill.findUnique({
      where: { id: bill.id },
      include: includeBill(),
    });
    const statementTotal = fresh.lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: { statementTotal: fresh.lines.length ? statementTotal : bill.statementTotal },
      include: includeBill(),
    });
    return { bill: updated };
  });

  // 导入明细（粘贴/Excel/OCR 解析后的行）
  app.post('/api/vendor-bills/:id/import-lines', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认账单不可改' });

    const b = request.body ?? {};
    let lines = Array.isArray(b.lines) ? b.lines : null;
    if (!lines && b.text) lines = parsePasteText(b.text);
    if (!lines?.length) return reply.code(400).send({ error: '没有可导入的明细行' });

    const replace = b.replace !== false;
    if (replace) {
      await prisma.vendorBillLine.deleteMany({ where: { billId: bill.id } });
    }

    await prisma.vendorBillLine.createMany({
      data: lines.map((l, i) => ({
        billId: bill.id,
        lineDate: String(l.lineDate || '').slice(0, 10),
        summary: String(l.summary || '').trim() || `第${i + 1}行`,
        quantity: l.quantity != null ? Number(l.quantity) : null,
        unitPrice: l.unitPrice != null ? Number(l.unitPrice) : null,
        amount: Number(l.amount) || 0,
        partnerRef: String(l.partnerRef || ''),
        orderCodeHint: String(l.orderCodeHint || ''),
        sortOrder: l.sortOrder != null ? Number(l.sortOrder) : i,
        matchStatus: 'unmatched',
      })),
    });

    const all = await prisma.vendorBillLine.findMany({ where: { billId: bill.id } });
    const statementTotal = b.keepStatementTotal
      ? bill.statementTotal
      : (b.statementTotal != null ? Number(b.statementTotal) : all.reduce((s, l) => s + l.amount, 0));

    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: {
        statementTotal,
        source: b.source || bill.source || 'paste',
        status: 'matching',
      },
      include: includeBill(),
    });
    return { bill: updated, imported: lines.length };
  });

  // 跑自动匹配
  app.post('/api/vendor-bills/:id/match', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({
      where: { id: request.params.id },
      include: includeBill(),
    });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认账单不可再匹配' });

    const vendor = await loadVendorMeta(prisma, bill.vendorId, bill.vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: bill.vendorName,
      aliases: vendor?.aliases || '',
      periodStart: bill.periodStart,
      periodEnd: bill.periodEnd,
    });

    const updates = autoMatchLines(bill.lines, ledger);
    for (const u of updates) {
      if (u.skip) continue;
      await prisma.vendorBillLine.update({
        where: { id: u.id },
        data: {
          matchStatus: u.matchStatus,
          matchConfidence: u.matchConfidence,
          matchedKind: u.matchedKind,
          matchedId: u.matchedId,
          orderId: u.orderId,
          orderCode: u.orderCode || '',
        },
      });
    }

    const fresh = await prisma.vendorBill.findUnique({
      where: { id: bill.id },
      include: includeBill(),
    });
    const totals = billTotals(fresh.lines, ledger);
    // 若只有总额无明细，保留手填 statementTotal
    const statementTotal = fresh.lines.length
      ? totals.statementTotal
      : (bill.statementTotal || totals.statementTotal);

    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: {
        statementTotal,
        systemTotal: totals.systemTotal,
        matchedTotal: totals.matchedTotal,
        status: 'matching',
      },
      include: includeBill(),
    });
    return { bill: updated, ledger, stats: {
      matched: updated.lines.filter((l) => l.matchStatus === 'matched').length,
      suspected: updated.lines.filter((l) => l.matchStatus === 'suspected').length,
      unmatched: updated.lines.filter((l) => l.matchStatus === 'unmatched').length,
    } };
  });

  // 可挂账订单搜索（对方账单 → 挂订单写成本）
  app.get('/api/vendor-bills/:id/settle-orders', { preHandler: [app.requireRole(VIEW)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    const vendor = await loadVendorMeta(prisma, bill.vendorId, bill.vendorName);
    const orders = await searchSettleOrders(prisma, {
      vendorName: bill.vendorName,
      aliases: vendor?.aliases || '',
      q: String(request.query?.q || ''),
      periodStart: bill.periodStart,
      periodEnd: bill.periodEnd,
    });
    return { orders };
  });

  // 处理单行：settle_to_order | accept_theirs | accept_ours | ignore | bind | confirm_match
  app.post('/api/vendor-bills/:id/lines/:lineId/resolve', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认账单不可改' });

    const line = await prisma.vendorBillLine.findFirst({
      where: { id: request.params.lineId, billId: bill.id },
    });
    if (!line) return reply.code(404).send({ error: '明细不存在' });

    const b = request.body ?? {};
    const action = b.action;
    const note = String(b.note || '');

    if (action === 'settle_to_order' || action === 'bind') {
      // 挂到订单并以对方金额写入成本（滞后结算的主路径）
      const { matchedKind, matchedId, orderId, orderCode } = b;
      if (!matchedKind || !matchedId) return reply.code(400).send({ error: '请选择要挂的订单环节' });
      await settleLineToTarget(prisma, {
        bill,
        line,
        matchedKind,
        matchedId,
        vendorName: bill.vendorName,
      });
      await prisma.vendorBillLine.update({
        where: { id: line.id },
        data: {
          matchStatus: 'accepted_theirs',
          matchConfidence: 100,
          matchedKind,
          matchedId,
          orderId: orderId || null,
          orderCode: orderCode || '',
          resolveNote: note || `已挂 ${orderCode || ''}，按对方金额 ${line.amount} 写入成本`,
        },
      });
    } else if (action === 'accept_theirs') {
      const working = {
        ...line,
        billId: bill.id,
        matchedKind: b.matchedKind || line.matchedKind,
        matchedId: b.matchedId || line.matchedId,
      };
      if (b.matchedKind && b.matchedId) {
        await prisma.vendorBillLine.update({
          where: { id: line.id },
          data: { matchedKind: b.matchedKind, matchedId: b.matchedId, orderId: b.orderId || line.orderId, orderCode: b.orderCode || line.orderCode },
        });
      }
      await applyAcceptTheirs(prisma, working);
      await prisma.vendorBillLine.update({
        where: { id: line.id },
        data: { matchStatus: 'accepted_theirs', resolveNote: note || '以对方为准，已回写系统' },
      });
    } else if (action === 'accept_ours') {
      await markSystemReconciled(prisma, line, bill.id);
      await prisma.vendorBillLine.update({
        where: { id: line.id },
        data: { matchStatus: 'accepted_ours', resolveNote: note || '以我方为准，记差异' },
      });
    } else if (action === 'ignore') {
      await prisma.vendorBillLine.update({
        where: { id: line.id },
        data: { matchStatus: 'ignored', resolveNote: note || '暂挂/下期' },
      });
    } else if (action === 'confirm_match') {
      // 确认匹配并以对方金额结算（成本滞后：默认认对方）
      const kind = b.matchedKind || line.matchedKind;
      const mid = b.matchedId || line.matchedId;
      if (!kind || !mid) return reply.code(400).send({ error: '没有可确认的匹配' });
      await settleLineToTarget(prisma, {
        bill,
        line,
        matchedKind: kind,
        matchedId: mid,
        vendorName: bill.vendorName,
      });
      await prisma.vendorBillLine.update({
        where: { id: line.id },
        data: {
          matchStatus: 'accepted_theirs',
          matchConfidence: Math.max(line.matchConfidence, 95),
          resolveNote: note || '确认匹配，按对方金额写入成本',
        },
      });
    } else {
      return reply.code(400).send({ error: '未知操作' });
    }

    const vendor = await loadVendorMeta(prisma, bill.vendorId, bill.vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: bill.vendorName,
      aliases: vendor?.aliases || '',
      periodStart: bill.periodStart,
      periodEnd: bill.periodEnd,
    });
    const fresh = await prisma.vendorBill.findUnique({
      where: { id: bill.id },
      include: includeBill(),
    });
    const settledTotal = fresh.lines
      .filter((l) => l.matchStatus === 'accepted_theirs' || l.matchStatus === 'accepted_ours')
      .reduce((s, l) => s + (Number(l.amount) || 0), 0);
    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: {
        matchedTotal: settledTotal,
        systemTotal: ledger.filter((r) => !r.unsettled).reduce((s, r) => s + r.amount, 0),
        status: 'matching',
      },
      include: includeBill(),
    });
    return { bill: updated, line: updated.lines.find((l) => l.id === line.id), ledger };
  });

  // 一键确认所有绿行（matched）
  app.post('/api/vendor-bills/:id/accept-matched', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({
      where: { id: request.params.id },
      include: includeBill(),
    });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    if (bill.status === 'confirmed') return reply.code(400).send({ error: '已确认' });

    let n = 0;
    for (const line of bill.lines) {
      if (line.matchStatus !== 'matched') continue;
      await markSystemReconciled(prisma, line, bill.id);
      n += 1;
    }
    return { ok: true, marked: n };
  });

  // 结案
  app.post('/api/vendor-bills/:id/confirm', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({
      where: { id: request.params.id },
      include: includeBill(),
    });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });

    const allowDiff = !!request.body?.allowDiff;
    const pending = bill.lines.filter((l) => ['unmatched', 'suspected'].includes(l.matchStatus));
    if (pending.length && !allowDiff) {
      return reply.code(400).send({
        error: `还有 ${pending.length} 条未处理（红/黄），处理完或勾选「允许带差异结案」`,
        pending: pending.length,
      });
    }

    // 绿行与已绑定行打上对账标
    for (const line of bill.lines) {
      if (['matched', 'bound', 'accepted_theirs', 'accepted_ours'].includes(line.matchStatus)) {
        await markSystemReconciled(prisma, line, bill.id);
      }
    }

    const vendor = await loadVendorMeta(prisma, bill.vendorId, bill.vendorName);
    const ledger = await buildVendorLedger(prisma, {
      vendorName: bill.vendorName,
      aliases: vendor?.aliases || '',
      periodStart: bill.periodStart,
      periodEnd: bill.periodEnd,
    });
    const totals = billTotals(bill.lines, ledger);
    const statementTotal = bill.lines.length ? totals.statementTotal : bill.statementTotal;

    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: {
        status: 'confirmed',
        confirmedAt: new Date(),
        confirmedBy: request.user.name,
        statementTotal,
        systemTotal: totals.systemTotal,
        matchedTotal: totals.matchedTotal,
        note: request.body?.note != null ? String(request.body.note) : bill.note,
      },
      include: includeBill(),
    });

    // 同步写一条旧 Statement（按结束月）方便旧视图
    const month = bill.periodEnd.slice(0, 7);
    await prisma.statement.create({
      data: {
        vendor: bill.vendorName,
        month,
        statementAmount: statementTotal,
        createdBy: request.user.name,
      },
    }).catch(() => {});

    await prisma.operationLog.create({
      data: {
        userId: request.user.id,
        userName: request.user.name,
        action: 'confirm_vendor_bill',
        detail: `确认对账 ${bill.vendorName} ${bill.periodStart}~${bill.periodEnd} 对方${statementTotal} 系统${totals.systemTotal}`,
      },
    });
    return { bill: updated };
  });

  app.post('/api/vendor-bills/:id/unconfirm', { preHandler: [app.requireRole(EDIT)] }, async (request, reply) => {
    const bill = await prisma.vendorBill.findUnique({ where: { id: request.params.id } });
    if (!bill) return reply.code(404).send({ error: '账单不存在' });
    const updated = await prisma.vendorBill.update({
      where: { id: bill.id },
      data: { status: 'matching', confirmedAt: null, confirmedBy: null },
      include: includeBill(),
    });
    return { bill: updated };
  });
}
