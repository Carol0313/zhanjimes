import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Customer, Order, OrderNode, PublicCostMonth, PurchaseItem, Statement, User, Vendor } from '@/types';
import { api, setToken, getToken, ApiError } from '@/api/client';

export interface NewOrderInput {
  kind?: Order['kind'];
  customer: string;
  product: string;
  quantity: number;
  unit: string;
  specs: string;
  designStatus: Order['designStatus'];
  saleAmount: number;
  unitPrice?: number;
  specialReq?: string;
  requirements?: string;
  deadline: string;
  knifeMoldFee: number;
  freight: number;
  freightPayer: Order['freightPayer'];
  pieceRate: number;
  products?: { name: string; boxType?: string; sizeMm?: string; quantity: number; unit: string; unitPrice: number; specs?: string }[];
  materials: { material: string; spec: string; quantity: number; unit: string; inStock?: boolean }[];
}

export interface CompletePayload {
  remark?: string;
  actualQty?: number;
  defectQty?: number;
  defectAction?: OrderNode['defectAction'];
  vendor?: string;
  outsourceFee?: number;
  expectReturn?: string;
  greyboardQty?: number;
  greyboardUnit?: string;
  workMinutes?: number;
}

export interface AccountOption {
  id: string;
  name: string;
  role: string;
  title: string;
}

interface Store {
  users: User[];              // 当前用户列表（登录页账号选项转换）
  accounts: AccountOption[];  // 登录页账号选项
  user: User | null;
  orders: Order[];
  publicCosts: PublicCostMonth[];
  statements: Statement[];
  vendors: Vendor[];
  customers: Customer[];
  publicItems: PurchaseItem[]; // 公共采购项（不归订单）
  loading: boolean;
  error: string | null;
  login: (name: string, password: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
  createOrder: (input: NewOrderInput) => Promise<Order>;
  deleteOrder: (orderId: string) => Promise<void>;
  updateOrderCosts: (orderId: string, patch: {
    knifeMoldFee?: number;
    freight?: number;
    freightPayer?: Order['freightPayer'];
    freightVendor?: string;
    pieceRate?: number;
    saleAmount?: number;
    unitPrice?: number;
    greyboardUnitPrice?: number;
    glueAmount?: number;
    cartonAmount?: number;
    otherCostAmount?: number;
  }) => Promise<void>;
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
  }) => Promise<void>;
  assignOrderNodes: (orderId: string, nodes: {
    key: string;
    title?: string | null;
    assigneeId?: string | null;
    assigneeName?: string | null;
    plannedDate?: string;
    instruction?: string;
  }[]) => Promise<void>;
  completeNode: (orderId: string, payload: CompletePayload) => Promise<void>;
  skipNode: (orderId: string) => Promise<void>;
  returnNode: (orderId: string, targetKey: string, reason: string) => Promise<void>;
  createOrderChange: (orderId: string, input: {
    summary: string;
    action: 'notify' | 'rewind';
    rewindToKey?: string;
    appendRequirements?: boolean;
    deadline?: string;
    product?: { name: string; quantity: number; unit?: string; boxType?: string; sizeMm?: string };
    material?: { material: string; quantity: number; unit?: string; spec?: string; expectedDate?: string };
  }) => Promise<void>;
  updatePurchaseItem: (orderId: string, itemId: string, patch: Partial<PurchaseItem>) => Promise<void>;
  addPurchaseItem: (orderId: string, input: { material: string; spec?: string; quantity: number; unit: string; expectedDate?: string; inStock?: boolean; category?: string }) => Promise<void>;
  deletePurchaseItem: (orderId: string, itemId: string) => Promise<void>;
  receiveItem: (orderId: string, itemId: string) => Promise<void>;
  uploadOrderFiles: (orderId: string, files: File[], opts?: { nodeKey?: string; kind?: string }) => Promise<void>;
  deleteOrderFile: (orderId: string, fileId: string) => Promise<void>;
  savePublicCost: (record: PublicCostMonth) => Promise<void>;
  deletePublicCost: (month: string) => Promise<void>;
  addStatement: (stmt: Omit<Statement, 'id'>) => Promise<void>;
  deleteStatement: (id: string) => Promise<void>;
  refreshAccounts: () => Promise<void>;
  createVendor: (input: { name: string; type: string; contact?: string; note?: string; aliases?: string; paymentDays?: number }) => Promise<void>;
  updateVendor: (id: string, patch: { name?: string; type?: string; contact?: string; note?: string; aliases?: string; paymentDays?: number }) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  addPublicItem: (input: { material: string; spec?: string; quantity: number; unit: string; expectedDate?: string; inStock?: boolean }) => Promise<void>;
  updatePublicItem: (itemId: string, patch: { supplier?: string; price?: number; expectedDate?: string; status?: string }) => Promise<void>;
  deletePublicItem: (itemId: string) => Promise<void>;
  receivePublicItem: (itemId: string) => Promise<void>;
  createCustomer: (input: { name: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) => Promise<void>;
  updateCustomer: (id: string, patch: { name?: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [user, setUser] = useState<User | null>(() => {
    // 同步恢复会话，避免刷新后被守卫误判踢回登录页
    const saved = sessionStorage.getItem('zhanji-mes-user');
    if (saved) {
      try { return JSON.parse(saved) as User; } catch { /* ignore */ }
    }
    return null;
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [publicCosts, setPublicCosts] = useState<PublicCostMonth[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [publicItems, setPublicItems] = useState<PurchaseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 启动：加载登录页账号列表；校验本地会话与令牌一致（防止旧令牌残留导致数据权限错乱）
  useEffect(() => {
    api.accounts().then((r) => setAccounts(r.users)).catch(() => setAccounts([]));
    const saved = sessionStorage.getItem('zhanji-mes-user');
    if (saved && getToken()) {
      api.me().then((r) => {
        let local: User | null = null;
        try { local = JSON.parse(saved) as User; } catch { /* ignore */ }
        if (!local || r.user.id !== local.id) {
          // 令牌属于其他账号（或已被重置），以令牌对应的账号为准
          const u: User = { id: r.user.id, name: r.user.name, role: r.user.role as User['role'], title: r.user.title };
          sessionStorage.setItem('zhanji-mes-user', JSON.stringify(u));
          setUser(u);
        }
      }).catch(() => {
        // 令牌失效：清空会话，回登录页
        setToken(null);
        sessionStorage.removeItem('zhanji-mes-user');
        setUser(null);
      });
    }
  }, []);

  const refreshAccounts = useCallback(async () => {
    const r = await api.accounts();
    setAccounts(r.users);
  }, []);

  const loadData = useCallback(async (u: User) => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.orders();
      setOrders(list);
      const v = await api.vendors().catch(() => ({ vendors: [] }));
      setVendors(v.vendors);
      if (['admin', 'finance', 'warehouse', 'director'].includes(u.role)) {
        const pi = await api.publicItems().catch(() => ({ items: [] }));
        setPublicItems(pi.items);
      }
      if (u.role === 'admin') {
        const c = await api.customers().catch(() => ({ customers: [] }));
        setCustomers(c.customers);
      }
      if (['admin', 'finance', 'director'].includes(u.role)) {
        const [pc, st] = await Promise.all([
          api.publicCosts().catch(() => ({ publicCosts: [] })),
          api.statements().catch(() => ({ statements: [] })),
        ]);
        setPublicCosts(pc.publicCosts);
        setStatements(st.statements);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '数据加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) void loadData(user);
  }, [user, loadData]);

  const login = useCallback(async (name: string, password: string) => {
    const res = await api.login(name, password);
    setToken(res.token);
    const u: User = { id: res.user.id, name: res.user.name, role: res.user.role as User['role'], title: res.user.title };
    sessionStorage.setItem('zhanji-mes-user', JSON.stringify(u));
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    sessionStorage.removeItem('zhanji-mes-user');
    setUser(null);
    setOrders([]);
  }, []);

  const refresh = useCallback(async () => {
    if (user) await loadData(user);
  }, [user, loadData]);

  const replaceOrder = useCallback((updated: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
  }, []);

  const run = useCallback(async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '操作失败');
      throw e;
    }
  }, []);

  const createOrder = useCallback(async (input: NewOrderInput): Promise<Order> => {
    const order = await api.createOrder(input);
    setOrders((prev) => [order, ...prev]);
    return order;
  }, []);

  const deleteOrder = useCallback(
    (orderId: string) =>
      run(async () => {
        await api.deleteOrder(orderId);
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }),
    [run],
  );

  const updateOrderCosts = useCallback(
    (orderId: string, patch: {
      knifeMoldFee?: number;
      freight?: number;
      freightPayer?: Order['freightPayer'];
      freightVendor?: string;
      pieceRate?: number;
      saleAmount?: number;
      unitPrice?: number;
      greyboardUnitPrice?: number;
      glueAmount?: number;
      cartonAmount?: number;
      otherCostAmount?: number;
    }) => run(async () => replaceOrder(await api.updateOrderCosts(orderId, patch))),
    [run, replaceOrder],
  );

  const updateFactoryCost = useCallback(
    (orderId: string, patch: {
      laborHours?: number;
      glueQty?: number;
      glueUnit?: string;
      cartonQty?: number;
      otherCostNote?: string;
      greyboardUnitPrice?: number;
      glueAmount?: number;
      cartonAmount?: number;
      otherCostAmount?: number;
    }) => run(async () => replaceOrder(await api.updateFactoryCost(orderId, patch))),
    [run, replaceOrder],
  );

  const assignOrderNodes = useCallback(
    (orderId: string, nodes: {
      key: string;
      title?: string | null;
      assigneeId?: string | null;
      assigneeName?: string | null;
      plannedDate?: string;
      instruction?: string;
    }[]) => run(async () => replaceOrder(await api.assignOrderNodes(orderId, nodes))),
    [run, replaceOrder],
  );

  const completeNode = useCallback(
    (orderId: string, payload: CompletePayload) =>
      run(async () => replaceOrder(await api.completeNode(orderId, payload))),
    [run, replaceOrder],
  );

  const skipNode = useCallback(
    (orderId: string) => run(async () => replaceOrder(await api.skipNode(orderId))),
    [run, replaceOrder],
  );

  const returnNode = useCallback(
    (orderId: string, targetKey: string, reason: string) =>
      run(async () => replaceOrder(await api.returnNode(orderId, targetKey, reason))),
    [run, replaceOrder],
  );

  const createOrderChange = useCallback(
    (orderId: string, input: {
      summary: string;
      action: 'notify' | 'rewind';
      rewindToKey?: string;
      appendRequirements?: boolean;
      deadline?: string;
      product?: { name: string; quantity: number; unit?: string; boxType?: string; sizeMm?: string };
      material?: { material: string; quantity: number; unit?: string; spec?: string; expectedDate?: string };
    }) => run(async () => replaceOrder(await api.createOrderChange(orderId, input))),
    [run, replaceOrder],
  );

  const updatePurchaseItem = useCallback(
    (orderId: string, itemId: string, patch: Partial<PurchaseItem>) =>
      run(async () => {
        const r = await api.updatePurchaseItem(orderId, itemId, patch);
        if (r.order) replaceOrder(r.order);
        else if (user) await loadData(user);
      }),
    [run, user, loadData, replaceOrder],
  );

  const receiveItem = useCallback(
    (orderId: string, itemId: string) =>
      run(async () => {
        await api.receiveItem(orderId, itemId);
        if (user) await loadData(user);
      }),
    [run, user, loadData],
  );

  const uploadOrderFiles = useCallback(
    (orderId: string, files: File[], opts?: { nodeKey?: string; kind?: string }) =>
      run(async () => {
        const r = await api.uploadOrderFiles(orderId, files, opts);
        replaceOrder(r.order);
      }),
    [run, replaceOrder],
  );

  const deleteOrderFile = useCallback(
    (orderId: string, fileId: string) =>
      run(async () => replaceOrder(await api.deleteOrderFile(orderId, fileId))),
    [run, replaceOrder],
  );

  const addPurchaseItem = useCallback(
    (orderId: string, input: { material: string; spec?: string; quantity: number; unit: string; expectedDate?: string; inStock?: boolean }) =>
      run(async () => replaceOrder(await api.addPurchaseItem(orderId, input))),
    [run, replaceOrder],
  );

  const deletePurchaseItem = useCallback(
    (orderId: string, itemId: string) =>
      run(async () => replaceOrder(await api.deletePurchaseItem(orderId, itemId))),
    [run, replaceOrder],
  );

  const savePublicCost = useCallback(
    (record: PublicCostMonth) =>
      run(async () => {
        await api.savePublicCost(record);
        const r = await api.publicCosts();
        setPublicCosts(r.publicCosts);
      }),
    [run],
  );

  const deletePublicCost = useCallback(
    (month: string) =>
      run(async () => {
        await api.deletePublicCost(month);
        setPublicCosts((prev) => prev.filter((p) => p.month !== month));
      }),
    [run],
  );

  const addStatement = useCallback(
    (stmt: Omit<Statement, 'id'>) =>
      run(async () => {
        await api.addStatement({ vendor: stmt.vendor, month: stmt.month, statementAmount: stmt.statementAmount });
        const r = await api.statements();
        setStatements(r.statements);
      }),
    [run],
  );

  const deleteStatement = useCallback(
    (id: string) =>
      run(async () => {
        await api.deleteStatement(id);
        setStatements((prev) => prev.filter((s) => s.id !== id));
      }),
    [run],
  );

  const users: User[] = useMemo(
    () => accounts.map((a) => ({ id: a.id, name: a.name, role: a.role as User['role'], title: a.title })),
    [accounts],
  );

  const reloadVendors = useCallback(async () => {
    const v = await api.vendors();
    setVendors(v.vendors);
  }, []);

  const createVendor = useCallback(
    (input: { name: string; type: string; contact?: string; note?: string }) =>
      run(async () => { await api.createVendor(input); await reloadVendors(); }),
    [run, reloadVendors],
  );

  const updateVendor = useCallback(
    (id: string, patch: { name?: string; type?: string; contact?: string; note?: string }) =>
      run(async () => { await api.updateVendor(id, patch); await reloadVendors(); }),
    [run, reloadVendors],
  );

  const deleteVendor = useCallback(
    (id: string) =>
      run(async () => { await api.deleteVendor(id); setVendors((prev) => prev.filter((v) => v.id !== id)); }),
    [run],
  );

  const reloadPublicItems = useCallback(async () => {
    const pi = await api.publicItems();
    setPublicItems(pi.items);
  }, []);

  const addPublicItem = useCallback(
    (input: { material: string; spec?: string; quantity: number; unit: string; expectedDate?: string; inStock?: boolean }) =>
      run(async () => { await api.addPublicItem(input); await reloadPublicItems(); }),
    [run, reloadPublicItems],
  );

  const updatePublicItem = useCallback(
    (itemId: string, patch: { supplier?: string; price?: number; expectedDate?: string; status?: string }) =>
      run(async () => { await api.updatePublicItem(itemId, patch); await reloadPublicItems(); }),
    [run, reloadPublicItems],
  );

  const deletePublicItem = useCallback(
    (itemId: string) =>
      run(async () => { await api.deletePublicItem(itemId); await reloadPublicItems(); }),
    [run, reloadPublicItems],
  );

  const receivePublicItem = useCallback(
    (itemId: string) =>
      run(async () => { await api.receivePublicItem(itemId); await reloadPublicItems(); }),
    [run, reloadPublicItems],
  );

  const reloadCustomers = useCallback(async () => {
    const c = await api.customers();
    setCustomers(c.customers);
  }, []);

  const createCustomer = useCallback(
    (input: { name: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) =>
      run(async () => { await api.createCustomer(input); await reloadCustomers(); }),
    [run, reloadCustomers],
  );

  const updateCustomer = useCallback(
    (id: string, patch: { name?: string; contact?: string; phone?: string; address?: string; invoiceInfo?: string; note?: string }) =>
      run(async () => { await api.updateCustomer(id, patch); await reloadCustomers(); }),
    [run, reloadCustomers],
  );

  const deleteCustomer = useCallback(
    (id: string) =>
      run(async () => { await api.deleteCustomer(id); setCustomers((prev) => prev.filter((c) => c.id !== id)); }),
    [run],
  );

  const value = useMemo<Store>(
    () => ({
      users, accounts, user, orders, publicCosts, statements, vendors, customers, publicItems, loading, error,
      login, logout, refresh, createOrder, deleteOrder, updateOrderCosts, updateFactoryCost, assignOrderNodes, completeNode, skipNode, returnNode,
      createOrderChange,
      updatePurchaseItem, addPurchaseItem, deletePurchaseItem, receiveItem, uploadOrderFiles, deleteOrderFile,
      savePublicCost, deletePublicCost, addStatement, deleteStatement,
      refreshAccounts, createVendor, updateVendor, deleteVendor,
      addPublicItem, updatePublicItem, deletePublicItem, receivePublicItem,
      createCustomer, updateCustomer, deleteCustomer,
    }),
    [users, accounts, user, orders, publicCosts, statements, vendors, customers, publicItems, loading, error,
     login, logout, refresh, createOrder, deleteOrder, updateOrderCosts, updateFactoryCost, assignOrderNodes, completeNode, skipNode, returnNode,
     createOrderChange,
     updatePurchaseItem, addPurchaseItem, deletePurchaseItem, receiveItem, uploadOrderFiles, deleteOrderFile,
     savePublicCost, deletePublicCost, addStatement, deleteStatement,
     refreshAccounts, createVendor, updateVendor, deleteVendor,
     addPublicItem, updatePublicItem, deletePublicItem, receivePublicItem,
     createCustomer, updateCustomer, deleteCustomer],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
