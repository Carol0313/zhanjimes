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
function mapOrder(raw: any): Order {
  return {
    ...nullsToUndefined(raw),
    nodes: (raw.nodes ?? []).map(nullsToUndefined),
    purchaseItems: (raw.items ?? []).map(nullsToUndefined),
    products: (raw.products ?? []).map(nullsToUndefined),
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
  completeNode: (orderId: string, payload: unknown) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/complete`, { method: 'POST', body: JSON.stringify(payload) }).then((r) => mapOrder(r.order)),
  skipNode: (orderId: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/skip`, { method: 'POST', body: '{}' }).then((r) => mapOrder(r.order)),
  returnNode: (orderId: string, targetKey: string, reason: string) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/return`, { method: 'POST', body: JSON.stringify({ targetKey, reason }) }).then((r) => mapOrder(r.order)),
  updatePurchaseItem: (orderId: string, itemId: string, patch: unknown) =>
    request<{ item: unknown }>(`/api/orders/${orderId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  addPurchaseItem: (orderId: string, input: unknown) =>
    request<{ order: unknown }>(`/api/orders/${orderId}/items`, { method: 'POST', body: JSON.stringify(input) }).then((r) => mapOrder(r.order)),
  receiveItem: (orderId: string, itemId: string) =>
    request<{ item: unknown }>(`/api/orders/${orderId}/items/${itemId}/receive`, { method: 'POST', body: '{}' }),

  // 成本
  publicCosts: () => request<{ publicCosts: import('@/types').PublicCostMonth[] }>('/api/public-costs'),
  savePublicCost: (record: import('@/types').PublicCostMonth) =>
    request('/api/public-costs', { method: 'POST', body: JSON.stringify(record) }),
  statements: () => request<{ statements: import('@/types').Statement[] }>('/api/statements'),
  addStatement: (stmt: { vendor: string; month: string; statementAmount: number }) =>
    request('/api/statements', { method: 'POST', body: JSON.stringify(stmt) }),
  deleteStatement: (id: string) => request(`/api/statements/${id}`, { method: 'DELETE' }),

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
  createVendor: (input: { name: string; type: string; contact?: string; note?: string }) =>
    request<{ vendor: import('@/types').Vendor }>('/api/vendors', { method: 'POST', body: JSON.stringify(input) }),
  updateVendor: (id: string, patch: { name?: string; type?: string; contact?: string; note?: string }) =>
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
};
