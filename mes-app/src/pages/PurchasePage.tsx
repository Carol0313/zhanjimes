import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CalendarClock, Camera, PackageCheck, Plus, Trash2, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import { fmtDate, fmtMoney, isOverdue, PURCHASE_STATUS_NAME } from '@/types';
import type { Order, PurchaseItem } from '@/types';
import ReceiveOcrDialog from '@/components/ReceiveOcrDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function todayStr(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function PurchasePage() {
  const {
    user, orders, updatePurchaseItem, addPurchaseItem, deletePurchaseItem, receiveItem, vendors,
    publicItems, addPublicItem, updatePublicItem, deletePublicItem, receivePublicItem,
  } = useStore();
  const [editTarget, setEditTarget] = useState<{ orderId: string | null; itemId: string } | null>(null);
  const [supplier, setSupplier] = useState('');
  const [supplierOther, setSupplierOther] = useState('');
  const [price, setPrice] = useState('');
  const [expected, setExpected] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  // 新增采购订单
  const [addOpen, setAddOpen] = useState(false);
  const [addScope, setAddScope] = useState<'order' | 'public'>('order');
  const [addOrderId, setAddOrderId] = useState('');
  const [addForm, setAddForm] = useState({ material: '', spec: '', quantity: '', unit: '张', expectedDate: '', inStock: false });
  const [ocrOpen, setOcrOpen] = useState(false);

  // order=null 表示公共材料（不归任何订单）
  const flat = useMemo(() => {
    const rows: { order: Order | null; item: PurchaseItem }[] = orders.flatMap(
      (o) => o.purchaseItems.map((pi) => ({ order: o as Order | null, item: pi })),
    );
    publicItems.forEach((pi) => rows.push({ order: null, item: pi }));
    return rows;
  }, [orders, publicItems]);
  if (!user) return null;

  const isPurchase = ['admin', 'finance'].includes(user.role);
  const isWarehouse = ['warehouse', 'admin'].includes(user.role);
  const today = todayStr();
  const paperVendors = vendors.filter((v) => v.type === 'paper');
  const activeOrders = orders.filter((o) => !o.completed);
  const addValid = (addScope === 'public' || addOrderId) && addForm.material.trim() && Number(addForm.quantity) > 0;

  const submitAdd = async () => {
    const input = {
      material: addForm.material.trim(),
      spec: addForm.spec.trim(),
      quantity: Number(addForm.quantity) || 0,
      unit: addForm.unit || '张',
      expectedDate: addForm.expectedDate || undefined,
      inStock: addForm.inStock,
    };
    if (addScope === 'public') await addPublicItem(input);
    else await addPurchaseItem(addOrderId, input);
    setAddOpen(false);
    setAddScope('order');
    setAddOrderId('');
    setAddForm({ material: '', spec: '', quantity: '', unit: '张', expectedDate: '', inStock: false });
  };

  // 收料看板：按约定到货日期分组，今天置顶
  const receivingGroups = useMemo(() => {
    const rows = flat.filter((r) => r.item.status !== 'received');
    const byDate = new Map<string, typeof rows>();
    rows.forEach((r) => {
      const d = r.item.expectedDate || '未定';
      if (!byDate.has(d)) byDate.set(d, []);
      byDate.get(d)!.push(r);
    });
    return [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [flat]);

  const openEdit = (orderId: string | null, itemId: string) => {
    const row = flat.find((r) => r.item.id === itemId);
    setEditTarget({ orderId, itemId });
    const existing = row?.item.supplier ?? '';
    const isKnown = paperVendors.some((v) => v.name === existing);
    setSupplier(existing && isKnown ? existing : existing ? '__other' : '');
    setSupplierOther(existing && !isKnown ? existing : '');
    setPrice(row?.item.price ? String(row.item.price) : '');
    setExpected(row?.item.expectedDate ?? '');
  };

  const saveEdit = async () => {
    if (!editTarget || savingEdit) return;
    const finalSupplier = (supplier === '__other' ? supplierOther : supplier).trim();
    if (!finalSupplier) {
      toast.error('请选择或填写供应商');
      return;
    }
    if (!expected) {
      toast.error('请填写约定到货日期');
      return;
    }
    const patch = {
      supplier: finalSupplier,
      price: Number(price) || 0,
      expectedDate: expected,
      status: 'purchased' as const,
    };
    setSavingEdit(true);
    try {
      if (editTarget.orderId) await updatePurchaseItem(editTarget.orderId, editTarget.itemId, patch);
      else await updatePublicItem(editTarget.itemId, patch);
      toast.success('采购信息已保存');
      setEditTarget(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReceive = (orderId: string | null, itemId: string) => {
    if (orderId) receiveItem(orderId, itemId);
    else receivePublicItem(itemId);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800">{isWarehouse && !isPurchase ? '收料' : '采购与收料'}</h2>
          <p className="text-sm text-slate-500 mt-1">
            {isWarehouse
              ? '对着送货单拍一张，系统认字，你点确认就收完了。'
              : '采购登记供应商与到货日；仓管用拍照收货。'}
          </p>
        </div>
        <div className="flex gap-2 shrink-0 flex-wrap">
          {isWarehouse && (
            <Button className="h-11 bg-emerald-600 hover:bg-emerald-700" onClick={() => setOcrOpen(true)}>
              <Camera className="h-4 w-4 mr-1.5" /> 拍照收货
            </Button>
          )}
          {isPurchase && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4 mr-1.5" /> 新增采购订单
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue={isPurchase ? 'purchase' : 'receive'}>
        <TabsList>
          <TabsTrigger value="purchase">采购需求（{flat.filter((r) => r.item.status !== 'received').length}）</TabsTrigger>
          <TabsTrigger value="receive">收料看板</TabsTrigger>
        </TabsList>

        {/* 采购需求 */}
        <TabsContent value="purchase">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>订单</TableHead><TableHead>材料</TableHead><TableHead>规格</TableHead>
                    <TableHead>数量</TableHead><TableHead>供应商</TableHead><TableHead>单价</TableHead>
                    <TableHead>约定到货</TableHead><TableHead>状态</TableHead><TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flat.map(({ order, item }) => {
                    const late = item.status !== 'received' && isOverdue(item.expectedDate, false);
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          {order ? (
                            <>
                              <Link to={`/orders/${order.id}`} className="text-blue-600 hover:underline font-medium">{order.code}</Link>
                              <div className="text-xs text-slate-400">{order.product}</div>
                            </>
                          ) : (
                            <>
                              <Badge className="bg-violet-600 hover:bg-violet-600">公共</Badge>
                              <div className="text-xs text-slate-400 mt-0.5">公共成本·辅料</div>
                            </>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">
                          {item.material}
                          {item.inStock && <Badge className="ml-1.5 bg-emerald-600 hover:bg-emerald-600 text-[11px]">现货</Badge>}
                        </TableCell>
                        <TableCell className="text-slate-500">{item.spec || '—'}</TableCell>
                        <TableCell>{item.quantity.toLocaleString()} {item.unit}</TableCell>
                        <TableCell>{item.supplier || <span className="text-slate-400">待指定</span>}</TableCell>
                        <TableCell>{item.price ? fmtMoney(item.price) : '—'}</TableCell>
                        <TableCell className={late ? 'text-red-600 font-medium' : ''}>{fmtDate(item.expectedDate)}</TableCell>
                        <TableCell>
                          <Badge variant={item.status === 'received' ? 'default' : 'secondary'}
                            className={item.status === 'received' ? 'bg-emerald-600 hover:bg-emerald-600' : ''}>
                            {PURCHASE_STATUS_NAME[item.status]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 justify-end">
                            {isPurchase && item.status !== 'received' && (
                              <Button size="sm" variant="outline" onClick={() => openEdit(order ? order.id : null, item.id)}>登记采购</Button>
                            )}
                            {user.role === 'admin' && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                title="删除"
                                onClick={async () => {
                                  if (!confirm(`确定删除采购项「${item.material}」？`)) return;
                                  try {
                                    if (order) await deletePurchaseItem(order.id, item.id);
                                    else await deletePublicItem(item.id);
                                    toast.success('已删除');
                                  } catch (e) {
                                    toast.error(e instanceof Error ? e.message : '删除失败');
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-red-400" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 收料看板 */}
        <TabsContent value="receive">
          {isWarehouse && (
            <button
              type="button"
              onClick={() => setOcrOpen(true)}
              className="w-full mb-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-5 py-6 text-left active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-emerald-600 p-4 text-white">
                  <Camera className="h-8 w-8" />
                </div>
                <div>
                  <div className="text-xl font-bold text-emerald-900">拍照收货</div>
                  <div className="text-base text-emerald-800/80 mt-1">拍送货单 → 自动认字 → 点确认</div>
                </div>
              </div>
            </button>
          )}
          {receivingGroups.length === 0 && (
            <Card><CardContent className="py-10 text-center text-slate-400">所有材料均已收货</CardContent></Card>
          )}
          <div className="space-y-4">
            {receivingGroups.map(([date, rows]) => {
              const isToday = date === today;
              const isPast = date < today;
              return (
                <Card key={date} className={isToday ? 'border-blue-400 ring-1 ring-blue-200' : isPast ? 'border-red-300' : ''}>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <CalendarClock className="h-4 w-4 text-slate-500" />
                      {date} 到货
                      {isToday && <Badge className="bg-blue-600 hover:bg-blue-600">今天</Badge>}
                      {isPast && <Badge variant="destructive">已逾期</Badge>}
                      <span className="text-xs text-slate-400 font-normal">{rows.length} 项</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="divide-y">
                      {rows.map(({ order, item }) => (
                        <div key={item.id} className="py-2.5 flex items-center gap-4 text-sm">
                          <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <span className="font-medium">{item.material}</span>
                            <span className="text-slate-500 ml-2">{item.spec}</span>
                            <span className="text-slate-500 ml-2">{item.quantity.toLocaleString()} {item.unit}</span>
                          </div>
                          <div className="text-xs text-slate-500 shrink-0">
                            {order ? (
                              <>
                                对应订单 <Link to={`/orders/${order.id}`} className="text-blue-600 hover:underline font-medium">{order.code}</Link>
                                <span className="ml-2 text-slate-400">{order.product}</span>
                              </>
                            ) : (
                              <Badge className="bg-violet-600 hover:bg-violet-600 text-[11px]">公共材料</Badge>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 w-32 shrink-0">
                            {item.supplier ? `供应商：${item.supplier}` : '供应商待指定'}
                          </div>
                          {isWarehouse ? (
                            <Button size="sm" className="shrink-0 bg-emerald-600 hover:bg-emerald-700" onClick={() => handleReceive(order ? order.id : null, item.id)}>
                              <PackageCheck className="h-3.5 w-3.5 mr-1" /> 确认收货
                            </Button>
                          ) : (
                            <Badge variant="secondary" className="shrink-0">{PURCHASE_STATUS_NAME[item.status]}</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      {/* 新增采购订单对话框 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增采购订单</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>归属 *</Label>
              <div className="flex gap-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() => setAddScope('order')}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    addScope === 'order'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'border-slate-300 text-slate-500 hover:border-blue-400 hover:text-blue-600'
                  }`}
                >
                  归属订单
                </button>
                <button
                  type="button"
                  onClick={() => setAddScope('public')}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                    addScope === 'public'
                      ? 'bg-violet-600 border-violet-600 text-white'
                      : 'border-slate-300 text-slate-500 hover:border-violet-400 hover:text-violet-600'
                  }`}
                >
                  公共材料
                </button>
              </div>
              {addScope === 'order' ? (
                <>
                  <Select value={addOrderId} onValueChange={setAddOrderId}>
                    <SelectTrigger className="mt-2"><SelectValue placeholder="选择这笔料用在哪张订单…" /></SelectTrigger>
                    <SelectContent>
                      {activeOrders.map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.code} · {o.product}（{o.customer}）</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-400 mt-1">这笔材料的费用会计入该订单的专属成本。</p>
                </>
              ) : (
                <p className="text-xs text-violet-600 bg-violet-50 rounded px-2 py-1.5 mt-2">
                  公共材料（如胶水、电池、磁铁）不专属任何订单，费用归入公共成本·辅料，按月按产值分摊到各订单。
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>材料名称 *</Label>
                <Input className="mt-1.5" value={addForm.material} onChange={(e) => setAddForm({ ...addForm, material: e.target.value })} placeholder="如：白卡纸、胶水" />
              </div>
              <div>
                <Label>规格</Label>
                <Input className="mt-1.5" value={addForm.spec} onChange={(e) => setAddForm({ ...addForm, spec: e.target.value })} placeholder="如：250g 787×1092" />
              </div>
              <div>
                <Label>数量 *</Label>
                <div className="flex gap-2 mt-1.5">
                  <Input type="number" value={addForm.quantity} onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })} />
                  <Input className="w-20" value={addForm.unit} onChange={(e) => setAddForm({ ...addForm, unit: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>约定到货</Label>
                <Input type="date" className="mt-1.5" value={addForm.expectedDate} onChange={(e) => setAddForm({ ...addForm, expectedDate: e.target.value })} />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAddForm({ ...addForm, inStock: !addForm.inStock })}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                addForm.inStock
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'border-slate-300 text-slate-500 hover:border-emerald-400 hover:text-emerald-600'
              }`}
            >
              现货（厂里已有，无需采购收货）
            </button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button disabled={!addValid} onClick={() => void submitAdd()}>添加</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 登记采购对话框 */}
      <Dialog open={!!editTarget} onOpenChange={(v) => !v && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>登记采购信息</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>供应商（从列表选择）</Label>
              <Select value={supplier} onValueChange={setSupplier}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="选择纸张供应商…" /></SelectTrigger>
                <SelectContent>
                  {paperVendors.map((v) => (
                    <SelectItem key={v.id} value={v.name}>{v.name}</SelectItem>
                  ))}
                  <SelectItem value="__other">其他（手动输入）</SelectItem>
                </SelectContent>
              </Select>
              {supplier === '__other' && (
                <Input className="mt-2" value={supplierOther} onChange={(e) => setSupplierOther(e.target.value)} placeholder="手动输入供应商名称" />
              )}
            </div>
            <div>
              <Label>采购单价（元）</Label>
              <Input type="number" className="mt-1.5" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="仅采购/财务/超管可见" />
            </div>
            <div>
              <Label>约定到货日期</Label>
              <Input type="date" className="mt-1.5" value={expected} onChange={(e) => setExpected(e.target.value)} />
            </div>
            <p className="text-xs text-slate-400">保存后状态变为「已下单」，仓管的收料看板将按约定日期展示该材料。</p>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={savingEdit} onClick={() => setEditTarget(null)}>取消</Button>
            <Button disabled={savingEdit} onClick={() => void saveEdit()}>
              {savingEdit ? '保存中…' : '保存'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReceiveOcrDialog
        open={ocrOpen}
        onOpenChange={setOcrOpen}
        pending={flat.filter((r) => r.item.status !== 'received')}
      />
    </div>
  );
}
