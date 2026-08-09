// 供应商对账：系统应付明细 + 账单行自动匹配

/** @param {string} aliasesCsv */
export function vendorNameSet(name, aliasesCsv = '') {
  const set = new Set();
  const add = (s) => {
    const t = String(s || '').trim().toLowerCase();
    if (t) set.add(t);
  };
  add(name);
  String(aliasesCsv || '')
    .split(/[,，;；|/]/)
    .forEach(add);
  return set;
}

export function namesMatch(vendorNames, candidate) {
  const c = String(candidate || '').trim().toLowerCase();
  if (!c) return false;
  for (const n of vendorNames) {
    if (!n) continue;
    if (c === n || c.includes(n) || n.includes(c)) return true;
  }
  return false;
}

function inPeriod(dateStr, start, end) {
  if (!dateStr) return false;
  const d = String(dateStr).slice(0, 10);
  if (d.length < 10) return false;
  return d >= start && d <= end;
}

function pickBizDate(...candidates) {
  for (const c of candidates) {
    const d = String(c || '').slice(0, 10);
    if (d.length >= 10) return d;
  }
  return '';
}

/**
 * 拉取某合作方在账期内可挂账的订单线索（费用可尚未填写——成本滞后结算）
 * @returns {Promise<Array>}
 */
export async function buildVendorLedger(prisma, { vendorName, aliases = '', periodStart, periodEnd }) {
  const names = vendorNameSet(vendorName, aliases);
  const [nodes, items, orders] = await Promise.all([
    // 有协作厂名即可：费用可为 0（等对账单再挂）
    prisma.orderNode.findMany({
      where: { vendor: { not: null } },
      include: {
        order: { select: { id: true, code: true, product: true, customer: true, quantity: true, unit: true } },
      },
    }),
    prisma.purchaseItem.findMany({
      where: { supplier: { not: '' } },
      include: { order: { select: { id: true, code: true, product: true, customer: true } } },
    }),
    prisma.order.findMany({
      where: {
        OR: [
          { freightVendor: { not: '' } },
          { freight: { gt: 0 }, freightPayer: 'zhanji' },
        ],
      },
      select: {
        id: true, code: true, product: true, customer: true,
        freight: true, freightVendor: true, freightPayer: true,
        freightReconciledBillId: true, freightReconciledAt: true,
        createdAt: true, deadline: true,
        nodes: { where: { key: 'delivery' }, select: { completedAt: true, plannedDate: true } },
      },
    }),
  ]);

  /** @type {any[]} */
  const rows = [];

  for (const n of nodes) {
    if (!namesMatch(names, n.vendor)) continue;
    const date = pickBizDate(n.completedAt, n.plannedDate, n.expectReturn);
    // 未完成也允许挂账：无日期时用账期结束日占位，但仍列入候选
    const inRange = date ? inPeriod(date, periodStart, periodEnd) : true;
    if (!inRange) continue;
    const amount = Number(n.outsourceFee) || 0;
    rows.push({
      kind: 'outsource',
      id: n.id,
      orderId: n.orderId,
      orderCode: n.order?.code || '',
      customer: n.order?.customer || '',
      product: n.order?.product || '',
      quantity: n.order?.quantity,
      unit: n.order?.unit,
      nodeKey: n.key,
      date: date || '',
      summary: `${n.title || n.key} · ${n.vendor}${amount ? '' : '（费用待对账）'}`,
      amount,
      unsettled: amount <= 0 && !n.reconciledBillId,
      reconciledBillId: n.reconciledBillId || null,
      alreadyReconciled: !!n.reconciledBillId,
    });
  }

  for (const it of items) {
    if (!namesMatch(names, it.supplier)) continue;
    const date = pickBizDate(it.receivedAt, it.expectedDate, it.order?.createdAt);
    const inRange = date ? inPeriod(date, periodStart, periodEnd) : true;
    if (!inRange) continue;
    const amount = (Number(it.price) || 0) * (Number(it.quantity) || 0);
    rows.push({
      kind: 'purchase',
      id: it.id,
      orderId: it.orderId || null,
      orderCode: it.order?.code || (it.orderId ? '' : '公共材料'),
      customer: it.order?.customer || '',
      product: it.material,
      date: date || '',
      summary: `${it.material}${it.spec ? ` ${it.spec}` : ''} × ${it.quantity}${it.unit}${amount ? '' : '（单价待对账）'}`,
      amount,
      unsettled: amount <= 0 && !it.reconciledBillId,
      reconciledBillId: it.reconciledBillId || null,
      alreadyReconciled: !!it.reconciledBillId,
    });
  }

  for (const o of orders) {
    if (!namesMatch(names, o.freightVendor)) continue;
    if (o.freightPayer && o.freightPayer !== 'zhanji') continue;
    const del = o.nodes?.[0];
    const date = pickBizDate(del?.completedAt, del?.plannedDate, o.deadline, o.createdAt);
    const inRange = date ? inPeriod(date, periodStart, periodEnd) : true;
    if (!inRange) continue;
    const amount = Number(o.freight) || 0;
    rows.push({
      kind: 'freight',
      id: o.id,
      orderId: o.id,
      orderCode: o.code,
      customer: o.customer || '',
      product: o.product,
      date: date || '',
      summary: `运费 · ${o.freightVendor || vendorName}${amount ? '' : '（费用待对账）'}`,
      amount,
      unsettled: amount <= 0 && !o.freightReconciledBillId,
      reconciledBillId: o.freightReconciledBillId || null,
      alreadyReconciled: !!o.freightReconciledBillId,
    });
  }

  rows.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.orderCode.localeCompare(b.orderCode));
  return rows;
}

/**
 * 搜索可挂账订单（对方说法对账：以账单行为准，挂到订单后写成本）
 */
export async function searchSettleOrders(prisma, {
  vendorName, aliases = '', q = '', periodStart, periodEnd, limit = 40,
}) {
  const names = vendorNameSet(vendorName, aliases);
  const keyword = String(q || '').trim().toLowerCase();

  const orders = await prisma.order.findMany({
    include: {
      nodes: true,
      items: true,
      products: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  const out = [];
  for (const o of orders) {
    if (keyword) {
      const blob = `${o.code} ${o.customer} ${o.product}`.toLowerCase();
      const hitProduct = (o.products || []).some((p) => String(p.name).toLowerCase().includes(keyword));
      if (!blob.includes(keyword) && !hitProduct) continue;
    }

    const outNodes = (o.nodes || []).filter((n) => namesMatch(names, n.vendor));
    const purchases = (o.items || []).filter((it) => namesMatch(names, it.supplier));
    const freightHit = namesMatch(names, o.freightVendor);

    // 账期内：外协完成日 / 收料日 / 下单日 任一落入，或已标明该厂但尚未填费
    const dates = [
      ...outNodes.map((n) => pickBizDate(n.completedAt, n.plannedDate)),
      ...purchases.map((it) => pickBizDate(it.receivedAt, it.expectedDate)),
      pickBizDate(o.createdAt, o.deadline),
    ].filter(Boolean);
    const inPeriodHit = dates.some((d) => inPeriod(d, periodStart, periodEnd));
    const linked = outNodes.length > 0 || purchases.length > 0 || freightHit;
    if (!linked && !keyword) {
      // 无关键词时只推已关联该厂的订单；有关键词则可搜全库挂账
      continue;
    }
    if (linked && !inPeriodHit && !keyword) continue;

    const targets = [];
    for (const n of outNodes.length ? outNodes : (o.nodes || []).filter((n) => ['printing', 'finishing'].includes(n.key))) {
      if (outNodes.length === 0 && !keyword) continue;
      targets.push({
        kind: 'outsource',
        id: n.id,
        nodeKey: n.key,
        label: n.title || n.key,
        currentAmount: Number(n.outsourceFee) || 0,
        alreadyReconciled: !!n.reconciledBillId,
      });
    }
    for (const it of purchases) {
      targets.push({
        kind: 'purchase',
        id: it.id,
        label: `${it.material}${it.spec ? ` ${it.spec}` : ''}`,
        currentAmount: (Number(it.price) || 0) * (Number(it.quantity) || 0),
        alreadyReconciled: !!it.reconciledBillId,
      });
    }
    if (freightHit || (keyword && names.size)) {
      // 关键词搜索时也可挂运费到该物流单
      if (freightHit || /物流|运费|跨越|快递/.test(vendorName)) {
        targets.push({
          kind: 'freight',
          id: o.id,
          label: '运费',
          currentAmount: Number(o.freight) || 0,
          alreadyReconciled: !!o.freightReconciledBillId,
        });
      }
    }

    // 印刷厂账单：订单未登记协作厂时，仍允许挂到印刷/后道节点
    if (!targets.length && keyword) {
      for (const n of (o.nodes || []).filter((n) => ['printing', 'finishing'].includes(n.key))) {
        targets.push({
          kind: 'outsource',
          id: n.id,
          nodeKey: n.key,
          label: `${n.title || n.key}（将写入协作厂）`,
          currentAmount: Number(n.outsourceFee) || 0,
          alreadyReconciled: !!n.reconciledBillId,
        });
      }
    }

    if (!targets.length) continue;
    out.push({
      orderId: o.id,
      orderCode: o.code,
      customer: o.customer,
      product: o.product,
      quantity: o.quantity,
      unit: o.unit,
      deadline: o.deadline,
      targets,
    });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * 以对方账单金额为准，挂到订单并写入成本（滞后结算）
 */
export async function settleLineToTarget(prisma, {
  bill, line, matchedKind, matchedId, vendorName,
}) {
  const amount = Number(line.amount) || 0;
  const at = new Date().toISOString();
  if (matchedKind === 'outsource') {
    const node = await prisma.orderNode.findUnique({ where: { id: matchedId } });
    if (!node) throw new Error('外协节点不存在');
    await prisma.orderNode.update({
      where: { id: matchedId },
      data: {
        outsourceFee: amount,
        vendor: node.vendor || vendorName || '',
        reconciledBillId: bill.id,
        reconciledAt: at,
      },
    });
  } else if (matchedKind === 'purchase') {
    const item = await prisma.purchaseItem.findUnique({ where: { id: matchedId } });
    if (!item) throw new Error('采购行不存在');
    const qty = Number(item.quantity) || 1;
    await prisma.purchaseItem.update({
      where: { id: item.id },
      data: {
        price: Math.round((amount / qty) * 10000) / 10000,
        supplier: item.supplier || vendorName || '',
        reconciledBillId: bill.id,
        reconciledAt: at,
      },
    });
  } else if (matchedKind === 'freight') {
    const order = await prisma.order.findUnique({ where: { id: matchedId } });
    if (!order) throw new Error('订单不存在');
    await prisma.order.update({
      where: { id: matchedId },
      data: {
        freight: amount,
        freightPayer: 'zhanji',
        freightVendor: order.freightVendor || vendorName || '',
        freightReconciledBillId: bill.id,
        freightReconciledAt: at,
      },
    });
  } else {
    throw new Error('未知挂账类型');
  }
}

function extractOrderCode(text, knownCodes) {
  const t = String(text || '');
  for (const code of knownCodes) {
    if (code && t.includes(code)) return code;
  }
  const m = t.match(/\b(Z[JY]-\d{4}-\d{3,})\b/i);
  return m ? m[1].toUpperCase().replace(/^zj/i, 'ZJ').replace(/^zy/i, 'ZY') : '';
}

function amountClose(a, b) {
  const x = Number(a) || 0;
  const y = Number(b) || 0;
  const diff = Math.abs(x - y);
  if (diff <= 1) return true;
  const base = Math.max(Math.abs(x), Math.abs(y), 1);
  return diff / base <= 0.005;
}

function daysApart(d1, d2) {
  if (!d1 || !d2 || d1.length < 10 || d2.length < 10) return 999;
  const a = new Date(d1.slice(0, 10) + 'T00:00:00');
  const b = new Date(d2.slice(0, 10) + 'T00:00:00');
  return Math.abs(Math.round((a - b) / 86400000));
}

/**
 * 自动匹配账单行 ↔ 系统应付
 * @param {any[]} billLines
 * @param {any[]} ledger
 */
export function autoMatchLines(billLines, ledger) {
  const knownCodes = [...new Set(ledger.map((r) => r.orderCode).filter(Boolean))];
  const used = new Set();
  const updates = [];

  for (const line of billLines) {
    // 已人工处理过的不重跑
    if (['accepted_theirs', 'accepted_ours', 'ignored', 'bound'].includes(line.matchStatus)) {
      updates.push({ id: line.id, skip: true });
      continue;
    }

    const hintCode =
      extractOrderCode(line.orderCodeHint, knownCodes) ||
      extractOrderCode(line.summary, knownCodes) ||
      extractOrderCode(line.partnerRef, knownCodes);

    let best = null;
    let bestScore = 0;
    let status = 'unmatched';

    for (const row of ledger) {
      if (used.has(`${row.kind}:${row.id}`)) continue;
      if (row.alreadyReconciled && row.reconciledBillId) continue;

      let score = 0;
      const codeHit = hintCode && row.orderCode && hintCode.toUpperCase() === row.orderCode.toUpperCase();
      const amtEq = Math.abs((Number(line.amount) || 0) - row.amount) < 0.01;
      const amtNear = amountClose(line.amount, row.amount);
      const dayDiff = daysApart(line.lineDate, row.date);

      if (codeHit && amtNear) score = 100;
      else if (codeHit) score = 80;
      else if (amtEq && dayDiff <= 7) score = 90;
      else if (amtEq && dayDiff <= 31) score = 75;
      else if (amtNear && dayDiff <= 7) score = 70;
      else if (amtEq) score = 60;
      else if (amtNear && dayDiff <= 31) score = 55;
      else continue;

      // 摘要关键词弱加分
      const summary = String(line.summary || '').toLowerCase();
      if (summary && row.product && summary.includes(String(row.product).toLowerCase().slice(0, 4))) {
        score += 5;
      }

      if (score > bestScore) {
        bestScore = score;
        best = row;
        status = score >= 85 ? 'matched' : 'suspected';
      }
    }

    if (best) {
      used.add(`${best.kind}:${best.id}`);
      updates.push({
        id: line.id,
        matchStatus: status,
        matchConfidence: bestScore,
        matchedKind: best.kind,
        matchedId: best.id,
        orderId: best.orderId,
        orderCode: best.orderCode,
      });
    } else {
      updates.push({
        id: line.id,
        matchStatus: 'unmatched',
        matchConfidence: 0,
        matchedKind: null,
        matchedId: null,
        orderId: null,
        orderCode: hintCode || '',
      });
    }
  }

  return updates;
}

/** 解析粘贴文本为账单行（TSV/CSV，首行可有表头） */
export function parsePasteText(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!raw) return [];
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];

  const sep = lines[0].includes('\t') ? '\t' : (lines[0].includes(',') && !lines[0].includes('，') ? ',' : /\s{2,}|\t/);
  const split = (line) => {
    if (typeof sep === 'string') return line.split(sep).map((c) => c.trim());
    return line.split(sep).map((c) => c.trim()).filter(Boolean);
  };

  let rows = lines.map(split);
  const header = rows[0].map((h) => h.toLowerCase());
  const looksHeader = header.some((h) => /日期|date|品名|摘要|金额|amount|单号|订单/.test(h));
  let map = { date: -1, summary: -1, amount: -1, qty: -1, price: -1, ref: -1, code: -1 };

  if (looksHeader) {
    header.forEach((h, i) => {
      if (/日期|date/.test(h)) map.date = i;
      else if (/金额|amount|合计|小计/.test(h)) map.amount = i;
      else if (/数量|qty/.test(h)) map.qty = i;
      else if (/单价|price/.test(h)) map.price = i;
      else if (/单号|单据|发票/.test(h)) map.ref = i;
      else if (/订单|order|展吉|zj-|zy-/.test(h)) map.code = i;
      else if (/品名|摘要|内容|项目|物料|规格/.test(h)) map.summary = i;
    });
    rows = rows.slice(1);
  } else {
    // 无表头：尝试 [日期, 摘要, 金额] 或 [摘要, 金额]
    map = { date: 0, summary: 1, amount: rows[0].length >= 3 ? 2 : 1, qty: -1, price: -1, ref: -1, code: -1 };
    if (rows[0].length === 2) map = { date: -1, summary: 0, amount: 1, qty: -1, price: -1, ref: -1, code: -1 };
  }

  const num = (s) => {
    if (s == null || s === '') return null;
    const n = Number(String(s).replace(/[,¥￥元\s]/g, ''));
    return Number.isFinite(n) ? n : null;
  };

  const out = [];
  rows.forEach((cols, idx) => {
    if (!cols.length) return;
    const amount = map.amount >= 0 ? num(cols[map.amount]) : num(cols[cols.length - 1]);
    if (amount == null || amount === 0) return;
    const summary = map.summary >= 0 ? (cols[map.summary] || '') : cols[0] || '';
    if (/合计|小计|总计|合计金额/.test(summary) && cols.length <= 3) {
      // 仍保留合计行，前端可用来对总额
    }
    out.push({
      lineDate: map.date >= 0 ? normalizeDate(cols[map.date]) : '',
      summary: String(summary || '').trim() || `第${idx + 1}行`,
      quantity: map.qty >= 0 ? num(cols[map.qty]) : null,
      unitPrice: map.price >= 0 ? num(cols[map.price]) : null,
      amount,
      partnerRef: map.ref >= 0 ? String(cols[map.ref] || '') : '',
      orderCodeHint: map.code >= 0 ? String(cols[map.code] || '') : '',
      sortOrder: idx,
    });
  });
  return out;
}

function normalizeDate(s) {
  const t = String(s || '').trim();
  if (!t) return '';
  const m = t.match(/(\d{4})[\/\-年.](\d{1,2})[\/\-月.](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  return t;
}

export async function applyAcceptTheirs(prisma, line) {
  const amount = Number(line.amount) || 0;
  if (!line.matchedKind || !line.matchedId) throw new Error('请先绑定系统明细');
  if (line.matchedKind === 'outsource') {
    await prisma.orderNode.update({
      where: { id: line.matchedId },
      data: { outsourceFee: amount, reconciledBillId: line.billId, reconciledAt: new Date().toISOString() },
    });
  } else if (line.matchedKind === 'purchase') {
    const item = await prisma.purchaseItem.findUnique({ where: { id: line.matchedId } });
    if (!item) throw new Error('采购行不存在');
    const qty = Number(item.quantity) || 1;
    await prisma.purchaseItem.update({
      where: { id: item.id },
      data: {
        price: Math.round((amount / qty) * 10000) / 10000,
        reconciledBillId: line.billId,
        reconciledAt: new Date().toISOString(),
      },
    });
  } else if (line.matchedKind === 'freight') {
    await prisma.order.update({
      where: { id: line.matchedId },
      data: {
        freight: amount,
        freightReconciledBillId: line.billId,
        freightReconciledAt: new Date().toISOString(),
      },
    });
  }
}

export async function markSystemReconciled(prisma, line, billId) {
  const at = new Date().toISOString();
  if (!line.matchedKind || !line.matchedId) return;
  if (line.matchedKind === 'outsource') {
    await prisma.orderNode.update({
      where: { id: line.matchedId },
      data: { reconciledBillId: billId, reconciledAt: at },
    });
  } else if (line.matchedKind === 'purchase') {
    await prisma.purchaseItem.update({
      where: { id: line.matchedId },
      data: { reconciledBillId: billId, reconciledAt: at },
    });
  } else if (line.matchedKind === 'freight') {
    await prisma.order.update({
      where: { id: line.matchedId },
      data: { freightReconciledBillId: billId, freightReconciledAt: at },
    });
  }
}

export function billTotals(lines, ledger) {
  const statementTotal = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const systemTotal = ledger.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const matchedTotal = lines
    .filter((l) => ['matched', 'suspected', 'accepted_theirs', 'accepted_ours', 'bound'].includes(l.matchStatus))
    .reduce((s, l) => s + (Number(l.amount) || 0), 0);
  return { statementTotal, systemTotal, matchedTotal };
}
