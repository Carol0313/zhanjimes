// ============ 展吉包装 MES · 领域模型（按 2026-08-08 业务梳理重写） ============

export type RoleKey =
  | 'admin'      // 李校峰、方建柱（老板：下单/工艺/设计/外协/采购/物流对接）
  | 'director'   // 厂长 阿德（生产方案/打样/派工/质检/车间）
  | 'finance'    // 财务（辅料采购/对账/公共成本，不看毛利）
  | 'warehouse'  // 李东（收料点数/入库/发货叫车）
  | 'diecut'     // 李连（模切机长）
  | 'line';      // 线长A、线长B（流水线）

export interface RoleDef {
  key: RoleKey;
  name: string;
  scope: string;
}

export const ROLES: Record<RoleKey, RoleDef> = {
  admin:     { key: 'admin',     name: '老板',   scope: '全部功能：下单、工艺设计、外协跟单、采购、成本毛利、用户权限' },
  director:  { key: 'director',  name: '厂长',   scope: '生产方案、打样、派工、盯进度、管车间、质检；不可见毛利与底价' },
  finance:   { key: 'finance',   name: '财务',   scope: '辅料采购、对账、公共成本录入分摊；不可见毛利' },
  warehouse: { key: 'warehouse', name: '仓管',   scope: '回厂点数、收料、入库、发货叫车、回签管理' },
  diecut:    { key: 'diecut',    name: '模切',   scope: '模切任务、刀模领用、报工报数' },
  line:      { key: 'line',      name: '线长',   scope: '流水线任务、派工到人、产量记录（计件）' },
};

export interface User {
  id: string;
  name: string;
  role: RoleKey;
  title: string;
}

// ============ 订单流程节点 ============

export interface NodeDef {
  key: string;
  name: string;
  role: RoleKey;
  ownerLabel: string;      // 实际负责人
  hint: string;
  optional?: boolean;      // 可跳过（如烫金/UV 按设计稿可有可无）
  outsourcing?: boolean;   // 外协节点（记录协作厂、协议价费用、预计回厂日期）
  needsOutput?: boolean;   // 需要记录实际产出数
}

export const NODE_DEFS: NodeDef[] = [
  { key: 'entry',     name: '下单录入',     role: 'admin',     ownerLabel: '李校峰/方建柱', hint: '产品、数量、交期、材质、工艺、价格一次录全' },
  { key: 'craft',     name: '工艺设计',     role: 'admin',     ownerLabel: '李校峰',       hint: '画图、拼版排版、确定材料用量、完稿' },
  { key: 'proofing',  name: '打样',         role: 'director',  ownerLabel: '阿德',         hint: '新产品定生产方案、打样确认' },
  { key: 'purchase',  name: '纸张采购',     role: 'admin',     ownerLabel: '李校峰/方建柱/财务', hint: '固定供应商，通常送到展吉厂' },
  { key: 'printing',  name: '外发印刷',     role: 'admin',     ownerLabel: '李校峰',       hint: '固定协作厂·协议价，记录预计回厂日期', outsourcing: true },
  { key: 'finishing', name: '外发烫金/UV',  role: 'admin',     ownerLabel: '李校峰',       hint: '按设计稿可有可无，印刷厂可直送', outsourcing: true, optional: true },
  { key: 'receive',   name: '回厂收料点数', role: 'warehouse', ownerLabel: '李东',         hint: '半成品回厂点数、辅料、刀模收货', needsOutput: true },
  { key: 'diecut',    name: '模切',         role: 'diecut',    ownerLabel: '李连',         hint: '刀模领用、模切报工、记录实际产出', needsOutput: true },
  { key: 'assembly',  name: '流水线',       role: 'line',      ownerLabel: '线长A/线长B',  hint: '糊盒/组装/贴窗，记录产量（计件）', needsOutput: true },
  { key: 'qc',        name: '质检',         role: 'director',  ownerLabel: '阿德/线长',    hint: '抽检，记录不合格数与处理方式', needsOutput: true },
  { key: 'stocking',  name: '入库',         role: 'warehouse', ownerLabel: '李东',         hint: '成品点数入库', needsOutput: true },
  { key: 'delivery',  name: '发货',         role: 'warehouse', ownerLabel: '李东',         hint: '跨越物流（默认）/货拉拉/快递，回签拍照+纸质' },
];

export type NodeStatus = 'pending' | 'done' | 'skipped';

export interface OrderNode {
  key: string;
  status: NodeStatus;
  plannedDate?: string;
  completedAt?: string;
  completedBy?: string;
  remark?: string;
  returned?: boolean;
  returnReason?: string;
  // 环节报数
  actualQty?: number;
  // 质检
  defectQty?: number;
  defectAction?: '返工' | '报废' | '补做';
  // 外协节点
  vendor?: string;
  outsourceFee?: number;
  expectReturn?: string;   // 预计回厂日期
}

// ============ 采购 / 收料 ============

export type PurchaseStatus = 'pending' | 'purchased' | 'received';

export const PURCHASE_STATUS_NAME: Record<PurchaseStatus, string> = {
  pending: '待采购',
  purchased: '已下单',
  received: '已收货',
};

export interface PurchaseItem {
  id: string;
  material: string;
  spec: string;
  quantity: number;
  unit: string;
  supplier: string;
  price: number | null;        // 服务端按角色脱敏，无权时为 null
  expectedDate: string;
  status: PurchaseStatus;
  inStock?: boolean;           // 现货：厂内已有，无需采购
  receivedAt?: string;
  receivedBy?: string;
}

// ============ 订单 ============

// 订单产品明细（一张订单可多个产品）
export interface OrderProduct {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;  // 服务端按角色脱敏
  specs: string;
}

export interface Order {
  id: string;
  code: string;
  customer: string;
  product: string;
  quantity: number;
  unit: string;
  specs: string;
  designStatus: '客户提供完整稿' | '半成品稿需处理' | '需展吉设计';
  saleAmount: number | null;   // 总价（元）服务端按角色脱敏，无权时为 null
  unitPrice?: number | null;   // 单价（元/个）
  specialReq?: string;         // 客户特殊要求
  deadline: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  nodes: OrderNode[];
  purchaseItems: PurchaseItem[];
  products?: OrderProduct[];   // 产品明细（新订单有多产品，老订单为空则看 product/quantity）
  completed: boolean;
  // 专属成本（订单级）
  knifeMoldFee: number;              // 刀模费（新开模）
  freight: number;                   // 运费
  freightPayer: 'zhanji' | 'customer'; // 运费承担方
  pieceRate: number;                 // 计件单价（元/个）
  // 服务端计算（仅 admin 返回）
  costTotal?: number;
  profit?: number;
}

// ============ 成本 ============

export interface OrderCosts {
  paper: number;        // 纸张 = Σ(采购项 单价×数量)
  outsource: number;    // 外协费 = Σ(外协节点费用)
  knifeMold: number;    // 刀模费
  freight: number;      // 运费（仅展吉付）
  pieceWage: number;    // 计件工资 = 流水线产出 × 计件单价
  total: number;
}

export function orderCosts(o: Order): OrderCosts {
  const paper = o.purchaseItems.reduce((s, pi) => s + (pi.price ?? 0) * pi.quantity, 0);
  const outsource = o.nodes.reduce((s, n) => s + (n.outsourceFee ?? 0), 0);
  const freight = o.freightPayer === 'zhanji' ? o.freight : 0;
  const assemblyNode = o.nodes.find((n) => n.key === 'assembly');
  const pieceWage = (assemblyNode?.actualQty ?? 0) * o.pieceRate;
  const total = paper + outsource + o.knifeMoldFee + freight + pieceWage;
  return { paper, outsource, knifeMold: o.knifeMoldFee, freight, pieceWage, total };
}

// 公共成本（按月录入，按产值占比分摊）
export interface PublicCostMonth {
  month: string;        // YYYY-MM
  rent: number;
  utilities: number;    // 水电
  depreciation: number; // 设备折旧
  salaries: number;     // 管理工资（老板+财务）
  supplies: number;     // 辅料
}

export function publicCostTotal(p: PublicCostMonth): number {
  return p.rent + p.utilities + p.depreciation + p.salaries + p.supplies;
}

// 对账单
export interface Statement {
  id: string;
  vendor: string;
  month: string;        // YYYY-MM
  statementAmount: number; // 对账单金额（财务录入）
}

// ============ 协作厂 / 供应商档案 ============

export interface Vendor {
  id: string;
  name: string;
  type: string;   // printing | stamping | uv | knife | paper | logistics | other
  contact: string;
  note: string;
}

// ============ 客户档案 ============

export interface Customer {
  id: string;
  name: string;
  contact: string;
  phone: string;
  address: string;
  invoiceInfo: string;  // 开票资料：抬头、税号、开户行及账号等
  note: string;
  orderCount?: number;    // 服务端统计：历史订单数
  lastOrderAt?: string;   // 服务端统计：最近下单日期
}

export const VENDOR_TYPE_NAME: Record<string, string> = {
  printing: '印刷厂',
  stamping: '烫金厂',
  uv: 'UV厂',
  knife: '刀模厂',
  paper: '纸张供应商',
  logistics: '物流/运输',
  other: '其他',
};

// 外协节点 → 可选供应商类型
export const NODE_VENDOR_TYPES: Record<string, string[]> = {
  printing: ['printing'],
  finishing: ['stamping', 'uv'],
};

// 站内通知
export interface AppNotification {
  id: string;
  type: 'task' | 'upcoming' | 'done' | 'overdue' | string; // task=正式待办 upcoming=预告 done=完结
  content: string;
  orderId?: string;
  nodeKey?: string;
  read: boolean;
  createdAt: string;
}

// ============ 派生工具 ============

export function currentNodeIndex(order: Order): number {
  if (order.completed) return NODE_DEFS.length;
  return order.nodes.findIndex((n) => n.status === 'pending');
}

export function currentNodeDef(order: Order): NodeDef | null {
  const i = currentNodeIndex(order);
  return i >= 0 && i < NODE_DEFS.length ? NODE_DEFS[i] : null;
}

export function isOverdue(dateStr: string | undefined, done: boolean): boolean {
  if (!dateStr || done) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(dateStr + 'T00:00:00') < today;
}

export function fmtDate(iso?: string): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fmtMoney(n: number): string {
  return '¥' + n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

// ============ 权限 ============

/** 售价可见：老板、财务、厂长 */
export function canSeeSaleAmount(user: User): boolean {
  return ['admin', 'finance', 'director'].includes(user.role);
}

/** 毛利仅李校峰、方建柱（admin）可见 —— 财务也不可见 */
export function canSeeProfit(user: User): boolean {
  return user.role === 'admin';
}

/** 采购价/供应商底价：老板、财务可见 */
export function canSeePurchasePrice(user: User): boolean {
  return ['admin', 'finance'].includes(user.role);
}

export function canViewOrder(user: User, order: Order): boolean {
  if (['admin', 'director', 'finance'].includes(user.role)) return true;
  return order.nodes.some((n) => {
    const def = NODE_DEFS.find((d) => d.key === n.key);
    return def?.role === user.role;
  });
}

export function canOperateNode(user: User, order: Order): boolean {
  if (['admin', 'director'].includes(user.role)) return true;
  const def = currentNodeDef(order);
  return !!def && def.role === user.role;
}

export function isMyTask(user: User, order: Order): boolean {
  if (order.completed) return false;
  const def = currentNodeDef(order);
  return !!def && def.role === user.role;
}
