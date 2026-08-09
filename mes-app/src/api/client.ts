// API 客户端：统一 fetch、token 管理、字段映射
import type { Order } from '@/types';

const TOKEN_KEY = 'zhanji-mes-token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body.error || `请求失败(${res.status})`);
  return body as T;
}

// 后端 items → 前端 purchaseItems；可选字段的 null 统一转为 undefined，
// 否则前端 `!== undefined` 判断会对 null 放行，渲染数字时崩溃
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function nullsToUndefined<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = v === null ? undefined : v;
  return out as T;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapFile(raw: any) {
  const f = nullsToUndefined(raw);
  return {
    ...f,
    url: f.path ? `/uploads/${String(f.path).replace(/^\/+/, '')}` : undefined,
  };
}

function mapOrder(raw: any): Order {
  return {
    ...nullsToUndefined(raw),
    kind: raw.kind === 'sample' ? 'sample' : 'bulk',
    requirements: raw.requirements ?? raw.specialReq ?? '',
    nodes: (raw.nodes ?? []).map(nullsToUndefined),
    purchaseItems: (raw.items ?? []).map(nullsToUndefined),
    products: (raw.products ?? []).map(nullsToUndefined),
    files: (raw.files ?? []).map(mapFile),
    changes: (raw.changes ?? []).map(nullsToUndefined),
  };
}

export const api = {
  // 认证
  accounts: () => request<{ users: { id: string; name: string; role: string; title: string }[] }>('/api/auth/accounts'),
  login: (name: string, password: string) =>
    request<{ token: string; user: { id: string; name: string; role: string; title: string } }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify({ name, password }) },
    ),

  // 订单
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  orders: async () => (await request<{ orders: any[] }>('/api/orders')).orders.map(mapOrder),
  createOrder: (input: unknown) =>
    request<{ order: unknown }>('/api/orders', { method: 'POST', body: JSON.stringify(input) }).then((r) => mapOrder(r.order)),
  deleteOrder: (orderId: string) =>
    request<{ ok: boolean; id: string; code: string }>(`/api/orders/${orderId}`, { method: 'DELETE' }),
  updateOrderCosts: (orderId: string, patch: {
    knifeMoldFee?: number;
    freight?: number;
    freightPayer?: 'zhanji' | 'customer';
    freightVendor?: string;
    pieceRate?: number;
    saleAmount?: number;
    unitPrice?: number;
    greyboardUnitPrice?: number;
    glueAmount?: number;
    cartonAmount?: number;
    otherCostAmount?: number;
  }) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/costs`, { method: 'PATCH', body: JSON.stringify(patch) }).then((r) => mapOrder(r.order)),
  updateFactoryCost: (orderId: string, patch: {
    laborHours?: number;
    glueQty?: number;
    glueUnit?: string;
    cartonQty?: number;
    otherCostNote?: string;
    greyboardUnitPrice?: number;
    glueAmount?: number;
    cartonAmount?: number;
    otherCostAmount?: number;
  }) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/factory-cost`, { method: 'PATCH', body: JSON.stringify(patch) }).then((r) => mapOrder(r.order)),
  assignOrderNodes: (orderId: string, nodes: {
    key: string;
    title?: string | null;
    assigneeId?: string | null;
    assigneeName?: string | null;
    plannedDate?: string;
    instruction?: string;
  }[]) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/assign`, {
      method: 'PATCH',
      body: JSON.stringify({ nodes }),
    }).then((r) => mapOrder(r.order)),
  completeNode: (orderId: string, payload: unknown) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/complete`, { method: 'POST', body: JSON.stringify(payload) }).then((r) => mapOrder(r.order)),
  skipNode: (orderId: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/skip`, { method: 'POST', body: '{}' }).then((r) => mapOrder(r.order)),
  returnNode: (orderId: string, targetKey: string, reason: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/return`, { method: 'POST', body: JSON.stringify({ targetKey, reason }) }).then((r) => mapOrder(r.order)),
  createOrderChange: (orderId: string, input: {
    summary: string;
    action: 'notify' | 'rewind';
    rewindToKey?: string;
    appendRequirements?: boolean;
    deadline?: string;
    product?: { name: string; quantity: number; unit?: string; boxType?: string; sizeMm?: string };
    material?: { material: string; quantity: number; unit?: string; spec?: string; expectedDate?: string };
  }) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/changes`, {
      method: 'POST',
      body: JSON.stringify(input),
    }).then((r) => mapOrder(r.order)),
  updatePurchaseItem: (orderId: string, itemId: string, patch: unknown) =>
    request<{ item: unknown; order?: unknown }>(`/api/orders/${orderId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }).then((r) => ({ item: nullsToUndefined(r.item as Record<string, unknown>), order: r.order ? mapOrder(r.order) : undefined })),
  addPurchaseItem: (orderId: string, input: unknown) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/items`, { method: 'POST', body: JSON.stringify(input) }).then((r) => mapOrder(r.order)),
  receiveItem: (orderId: string, itemId: string) =>
    request<{ item: unknown }>(`/api/orders/${orderId}/items/${itemId}/receive`, { method: 'POST', body: '{}' }),
  deletePurchaseItem: (orderId: string, itemId: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/items/${itemId}`, { method: 'DELETE' }).then((r) => mapOrder(r.order)),
  deletePublicItem: (itemId: string) =>
    request(`/api/purchase-items/${itemId}`, { method: 'DELETE' }),

  uploadOrderFiles: async (orderId: string, files: File[], opts?: { nodeKey?: string; kind?: string }) => {
    const fd = new FormData();
    if (opts?.nodeKey) fd.append('nodeKey', opts.nodeKey);
    if (opts?.kind) fd.append('kind', opts.kind);
    for (const f of files) fd.append('files', f);
    const token = getToken();
    const res = await fetch(`/api/orders/${orderId}/files`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: fd,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(res.status, body.error || `上传失败(${res.status})`);
    return { files: (body.files ?? []).map(mapFile), order: mapOrder(body.order) };
  },
  deleteOrderFile: (orderId: string, fileId: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/files/${fileId}`, { method: 'DELETE' }).then((r) => mapOrder(r.order)),

  // 成本
  publicCosts: () => request<{ publicCosts: import('@/types').PublicCostMonth[] }>('/api/public-costs'),
  savePublicCost: (record: import('@/types').PublicCostMonth) =>
    request('/api/public-costs', { method: 'POST', body: JSON.stringify(record) }),
  deletePublicCost: (month: string) =>
    request(`/api/public-costs/${encodeURIComponent(month)}`, { method: 'DELETE' }),
  statements: () => request<{ statements: import('@/types').Statement[] }>('/api/statements'),
  addStatement: (stmt: { vendor: string; month: string; statementAmount: number }) =>
    request('/api/statements', { method: 'POST', body: JSON.stringify(stmt) }),
  deleteStatement: (id: string) => request(`/api/statements/${id}`, { method: 'DELETE' }),

  vendorLedger: (q: { vendor: string; from: string; to: string; vendorId?: string }) => {
    const params = new URLSearchParams({ vendor: q.vendor, from: q.from, to: q.to });
    if (q.vendorId) params.set('vendorId', q.vendorId);
    return request<{ ledger: import('@/types').VendorLedgerRow[]; systemTotal: number }>(`/api/vendor-ledger?${params}`);
  },
  vendorBillReminders: () =>
    request<{ reminders: import('@/types').VendorBillReminder[] }>('/api/vendor-bill-reminders'),
  vendorBills: () => request<{ bills: import('@/types').VendorBill[] }>('/api/vendor-bills'),
  vendorBill: (id: string) =>
    request<{
      bill: import('@/types').VendorBill;
      ledger: import('@/types').VendorLedgerRow[];
      vendor: import('@/types').Vendor | null;
    }>(`/api/vendor-bills/${id}`),
  createVendorBill: (input: {
    vendorName: string;
    vendorId?: string;
    periodStart: string;
    periodEnd: string;
    statementTotal?: number;
    source?: string;
    note?: string;
  }) =>
    request<{ bill: import('@/types').VendorBill; ledger: import('@/types').VendorLedgerRow[] }>(
      '/api/vendor-bills',
      { method: 'POST', body: JSON.stringify(input) },
    ),
  patchVendorBill: (id: string, patch: { statementTotal?: number; note?: string; periodStart?: string; periodEnd?: string }) =>
    request<{ bill: import('@/types').VendorBill }>(`/api/vendor-bills/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteVendorBill: (id: string) => request(`/api/vendor-bills/${id}`, { method: 'DELETE' }),
  deleteVendorBillLine: (billId: string, lineId: string) =>
    request<{ bill: import('@/types').VendorBill }>(`/api/vendor-bills/${billId}/lines/${lineId}`, { method: 'DELETE' }),
  importVendorBillLines: (id: string, body: {
    lines?: Partial<import('@/types').VendorBillLine>[];
    text?: string;
    source?: string;
    replace?: boolean;
    statementTotal?: number;
    keepStatementTotal?: boolean;
  }) =>
    request<{ bill: import('@/types').VendorBill; imported: number }>(
      `/api/vendor-bills/${id}/import-lines`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  matchVendorBill: (id: string) =>
    request<{
      bill: import('@/types').VendorBill;
      ledger: import('@/types').VendorLedgerRow[];
      stats: { matched: number; suspected: number; unmatched: number };
    }>(`/api/vendor-bills/${id}/match`, { method: 'POST', body: '{}' }),
  settleOrders: (billId: string, q?: string) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    const qs = params.toString();
    return request<{
      orders: {
        orderId: string;
        orderCode: string;
        customer: string;
        product: string;
        quantity: number;
        unit: string;
        deadline: string;
        targets: {
          kind: string;
          id: string;
          nodeKey?: string;
          label: string;
          currentAmount: number;
          alreadyReconciled: boolean;
        }[];
      }[];
    }>(`/api/vendor-bills/${billId}/settle-orders${qs ? `?${qs}` : ''}`);
  },
  resolveVendorBillLine: (billId: string, lineId: string, body: {
    action: 'bind' | 'settle_to_order' | 'accept_theirs' | 'accept_ours' | 'ignore' | 'confirm_match';
    note?: string;
    matchedKind?: string;
    matchedId?: string;
    orderId?: string | null;
    orderCode?: string;
  }) =>
    request<{
      bill: import('@/types').VendorBill;
      line: import('@/types').VendorBillLine;
      ledger?: import('@/types').VendorLedgerRow[];
    }>(
      `/api/vendor-bills/${billId}/lines/${lineId}/resolve`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  acceptMatchedVendorBill: (id: string) =>
    request<{ ok: boolean; marked: number }>(`/api/vendor-bills/${id}/accept-matched`, { method: 'POST', body: '{}' }),
  confirmVendorBill: (id: string, body?: { allowDiff?: boolean; note?: string }) =>
    request<{ bill: import('@/types').VendorBill }>(`/api/vendor-bills/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),
  unconfirmVendorBill: (id: string) =>
    request<{ bill: import('@/types').VendorBill }>(`/api/vendor-bills/${id}/unconfirm`, { method: 'POST', body: '{}' }),
  ocrStatement: (imageDataUrl: string) =>
    request<{
      parsed: {
        vendor: string;
        periodStart: string;
        periodEnd: string;
        statementTotal: number | null;
        lines: {
          lineDate: string;
          summary: string;
          quantity: number | null;
          unitPrice: number | null;
          amount: number;
          partnerRef: string;
          orderCodeHint: string;
        }[];
        rawHint: string;
      };
    }>('/api/ai/ocr-statement', { method: 'POST', body: JSON.stringify({ image: imageDataUrl }) }),

  // 站内通知
  notifications: () =>
    request<{ notifications: import('@/types').AppNotification[]; unread: number }>('/api/notifications'),
  markNotificationRead: (id: string) => request(`/api/notifications/${id}/read`, { method: 'POST', body: '{}' }),
  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'POST', body: '{}' }),

  // 用户管理（仅 admin）
  updateUser: (id: string, patch: { role?: string; title?: string }) =>
    request<{ user: { id: string; name: string; role: string; title: string } }>(
      `/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  createUser: (input: { name: string; role: string; title?: string; password?: string }) =>
    request<{ user: { id: string; name: string; role: string; title: string }; initialPassword: string }>(
      '/api/users', { method: 'POST', body: JSON.stringify(input) }),
  resetUserPassword: (id: string, password: string) =>
    request(`/api/users/${id}/password`, { method: 'POST', body: JSON.stringify({ password }) }),

  // 公共采购项（不归订单的材料）
  publicItems: () =>
    request<{ items: import('@/types').PurchaseItem[] }>('/api/purchase-items/public')
      .then((r) => ({ items: r.items.map(nullsToUndefined) })),
  addPublicItem: (input: unknown) =>
    request<{ item: unknown }>('/api/purchase-items/public', { method: 'POST', body: JSON.stringify(input) }),
  updatePublicItem: (itemId: string, patch: unknown) =>
    request<{ item: unknown }>(`/api/purchase-items/${itemId}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  receivePublicItem: (itemId: string) =>
    request<{ item: unknown }>(`/api/purchase-items/${itemId}/receive`, { method: 'POST', body: '{}' }),

  // 客户档案（仅 admin）
  customers: () => request<{ customers: import('@/types').Customer[] }>('/api/customers'),
  createCustomer: (input: { name: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) =>
    request<{ customer: import('@/types').Customer }>('/api/customers', { method: 'POST', body: JSON.stringify(input) }),
  updateCustomer: (id: string, patch: { name?: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) =>
    request<{ customer: import('@/types').Customer }>(`/api/customers/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteCustomer: (id: string) => request(`/api/customers/${id}`, { method: 'DELETE' }),

  // 供应商档案
  vendors: () => request<{ vendors: import('@/types').Vendor[] }>('/api/vendors'),
  createVendor: (input: { name: string; type: string; contact?: string; note?: string; aliases?: string; paymentDays?: number }) =>
    request<{ vendor: import('@/types').Vendor }>('/api/vendors', { method: 'POST', body: JSON.stringify(input) }),
  updateVendor: (id: string, patch: { name?: string; type?: string; contact?: string; note?: string; aliases?: string; paymentDays?: number }) =>
    request<{ vendor: import('@/types').Vendor }>(`/api/vendors/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteVendor: (id: string) => request(`/api/vendors/${id}`, { method: 'DELETE' }),

  // AI
  me: () => request<{ user: { id: string; name: string; role: string; title: string } }>('/api/auth/me'),
  parseReport: (text: string, nodeKey?: string) =>
    request<{ parsed: { actualQty: number | null; defectQty: number | null; defectAction: string | null; remark: string | null } }>(
      '/api/ai/parse-report',
      { method: 'POST', body: JSON.stringify({ text, nodeKey }) },
    ),
  morningBrief: () => request<{ brief: string; orderCount?: number }>('/api/ai/morning-brief', { method: 'POST', body: '{}' }),
  ask: (question: string) => request<{ answer: string }>('/api/ai/ask', { method: 'POST', body: JSON.stringify({ question }) }),
  ocrDelivery: (imageDataUrl: string) =>
    request<{
      parsed: {
        supplier: string;
        date: string;
        docNo: string;
        plate: string;
        driverPhone: string;
        items: { name: string; spec: string; quantity: number; unit: string; unitPrice: number | null; amount: number | null }[];
        rawHint: string;
      };
    }>('/api/ai/ocr-delivery', { method: 'POST', body: JSON.stringify({ image: imageDataUrl }) }),
  confirmReceive: (items: { itemId: string; orderId?: string | null; quantity?: number }[], note?: string) =>
    request<{ ok: boolean; count: number }>('/api/receive/confirm', {
      method: 'POST',
      body: JSON.stringify({ items, note }),
    }),
};
