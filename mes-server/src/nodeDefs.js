// 服务端共享的订单流程节点定义（与前端 types/index.ts 保持一致）

/** 大货订单全流程 */
export const BULK_NODE_DEFS = [
  { key: 'entry',     name: '下单录入',     role: 'admin' },
  { key: 'craft',     name: '工艺设计',     role: 'admin' },
  { key: 'proofing',  name: '打样确认',     role: 'director' }, // 大货链上可选确认；独立打样单见 SAMPLE
  { key: 'purchase',  name: '纸张采购',     role: 'admin' },
  { key: 'printing',  name: '外发印刷',     role: 'admin',    outsourcing: true },
  { key: 'finishing', name: '外发烫金/UV',  role: 'admin',    outsourcing: true, optional: true },
  { key: 'receive',   name: '回厂收料点数', role: 'warehouse', needsOutput: true },
  { key: 'diecut',    name: '模切',         role: 'diecut',   needsOutput: true },
  { key: 'assembly',  name: '流水线',       role: 'line',     needsOutput: true },
  { key: 'qc',        name: '质检',         role: 'director', needsOutput: true },
  { key: 'stocking',  name: '入库',         role: 'warehouse', needsOutput: true },
  { key: 'delivery',  name: '发货',         role: 'warehouse' },
];

/** 打样单短流程：老板写要求 → 阿德安排 → 李连做样 → 阿德确认 → 寄出 */
export const SAMPLE_NODE_DEFS = [
  { key: 'entry',       name: '发起打样', role: 'admin' },
  { key: 'sample_plan', name: '安排打样', role: 'director' },
  { key: 'sample_make', name: '做样品',   role: 'diecut',    needsOutput: true },
  { key: 'sample_ok',   name: '确认样品', role: 'director' },
  { key: 'sample_send', name: '寄出样品', role: 'warehouse' },
];

/** 兼容旧引用：默认大货 */
export const NODE_DEFS = BULK_NODE_DEFS;

export function nodeDefsFor(kind) {
  return kind === 'sample' ? SAMPLE_NODE_DEFS : BULK_NODE_DEFS;
}

export function currentNodeIndex(order) {
  const defs = nodeDefsFor(order.kind);
  if (order.completed) return defs.length;
  return order.nodes.findIndex((n) => n.status === 'pending');
}

export function currentNodeDef(order) {
  const defs = nodeDefsFor(order.kind);
  const i = currentNodeIndex(order);
  return i >= 0 && i < defs.length ? defs[i] : null;
}

/** 订单成本合计（纸张/配件采购 + 外协 + 刀模运费计件 + 灰板价×用量 + 胶/箱/其他金额） */
export function computeOrderCostTotal(order) {
  const items = order.items || order.purchaseItems || [];
  const nodes = order.nodes || [];
  const paper = items.reduce((s, pi) => s + (pi.price ?? 0) * pi.quantity, 0);
  const outsource = nodes.reduce((s, n) => s + (n.outsourceFee ?? 0), 0);
  const freight = order.freightPayer === 'zhanji' ? (order.freight ?? 0) : 0;
  const assembly = nodes.find((n) => n.key === 'assembly');
  const pieceWage = (assembly?.actualQty ?? 0) * (order.pieceRate ?? 0);
  const diecut = nodes.find((n) => n.key === 'diecut') || nodes.find((n) => n.key === 'sample_make');
  const gbQty = diecut?.greyboardQty ?? 0;
  const greyboard = gbQty * (order.greyboardUnitPrice ?? 0);
  const glue = order.glueAmount ?? 0;
  const carton = order.cartonAmount ?? 0;
  const other = order.otherCostAmount ?? 0;
  return paper + outsource + (order.knifeMoldFee ?? 0) + freight + pieceWage + greyboard + glue + carton + other;
}

/** 毛利仅 admin 可见：序列化时按角色裁剪敏感字段 */
export function serializeOrder(order, user) {
  const o = { ...order };
  const isAdmin = user.role === 'admin';
  const canSeeSale = ['admin', 'finance', 'director'].includes(user.role);
  const canSeePurchase = ['admin', 'finance'].includes(user.role);

  if (!canSeeSale) {
    o.saleAmount = null;
    o.unitPrice = null;
    if (o.products) o.products = o.products.map((p) => ({ ...p, unitPrice: null }));
  }
  if (!canSeePurchase) {
    o.items = (o.items || []).map((pi) => ({ ...pi, price: null, supplier: pi.supplier ? '***' : '' }));
    o.nodes = (o.nodes || []).map((n) => ({ ...n, outsourceFee: n.outsourceFee != null ? null : undefined }));
    o.greyboardUnitPrice = o.greyboardUnitPrice != null ? null : undefined;
    o.glueAmount = o.glueAmount != null ? null : undefined;
    o.cartonAmount = o.cartonAmount != null ? null : undefined;
    o.otherCostAmount = o.otherCostAmount != null ? null : undefined;
  }
  if (isAdmin) {
    o.costTotal = computeOrderCostTotal(o);
    o.profit = (o.saleAmount ?? 0) - o.costTotal;
  }
  return o;
}
