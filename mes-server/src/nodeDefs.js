// 服务端共享的订单流程节点定义（与前端 types/index.ts 保持一致）
export const NODE_DEFS = [
  { key: 'entry',     name: '下单录入',     role: 'admin' },
  { key: 'craft',     name: '工艺设计',     role: 'admin' },
  { key: 'proofing',  name: '打样',         role: 'director' },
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

export function currentNodeIndex(order) {
  if (order.completed) return NODE_DEFS.length;
  return order.nodes.findIndex((n) => n.status === 'pending');
}

export function currentNodeDef(order) {
  const i = currentNodeIndex(order);
  return i >= 0 && i < NODE_DEFS.length ? NODE_DEFS[i] : null;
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
    o.items = o.items.map((pi) => ({ ...pi, price: null, supplier: pi.supplier ? '***' : '' }));
    o.nodes = o.nodes.map((n) => ({ ...n, outsourceFee: n.outsourceFee != null ? null : undefined }));
  }
  // 毛利只算给老板
  if (isAdmin) {
    const paper = o.items.reduce((s, pi) => s + (pi.price ?? 0) * pi.quantity, 0);
    const outsource = o.nodes.reduce((s, n) => s + (n.outsourceFee ?? 0), 0);
    const freight = o.freightPayer === 'zhanji' ? o.freight : 0;
    const assembly = o.nodes.find((n) => n.key === 'assembly');
    const pieceWage = (assembly?.actualQty ?? 0) * o.pieceRate;
    o.costTotal = paper + outsource + o.knifeMoldFee + freight + pieceWage;
    o.profit = (o.saleAmount ?? 0) - o.costTotal;
  }
  return o;
}
