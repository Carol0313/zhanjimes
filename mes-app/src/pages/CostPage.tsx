import { useMemo, useState } from 'react';
import { EyeOff, Plus, Trash2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order } from '@/types';
import {
  canSeeProfit, canSeeSaleAmount, fmtMoney, orderCosts, publicCostTotal,
} from '@/types';
import OrderCostSheet from '@/components/OrderCostSheet';
import ReconcileWorkbench from '@/components/ReconcileWorkbench';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function CostPage() {
  const { user, orders, publicCosts, savePublicCost, deleteOrder, deletePublicCost } = useStore();
  const [pubOpen, setPubOpen] = useState(false);
  const [pubForm, setPubForm] = useState({ month: '', rent: '', utilities: '', depreciation: '', salaries: '', supplies: '' });
  const [sheetOrder, setSheetOrder] = useState<Order | null>(null);

  const orderRows = useMemo(() => orders.map((o) => ({ order: o, costs: orderCosts(o) })), [orders]);

  if (!user) return null;
  const showSale = canSeeSaleAmount(user);
  const showProfit = canSeeProfit(user);
  const canEdit = ['admin', 'finance'].includes(user.role);
  const isBoss = user.role === 'admin';

  // 公共成本分摊预览：按订单金额（产值）占比分摊到当月订单
  const allocPreview = (month: string, total: number) => {
    const monthOrders = orderRows.filter((r) => r.order.createdAt.slice(0, 7) === month);
    const rows = monthOrders.length ? monthOrders : orderRows;
    const saleSum = rows.reduce((s, r) => s + (r.order.saleAmount ?? 0), 0);
    return rows.map((r) => ({
      code: r.order.code,
      sale: r.order.saleAmount,
      share: saleSum ? ((r.order.saleAmount ?? 0) / saleSum) * 100 : 0,
      alloc: saleSum ? ((r.order.saleAmount ?? 0) / saleSum) * total : 0,
    }));
  };

  return (
    <div className="space-y-5 max-w-7xl">
      <div>
        <h2 className="text-xl font-bold text-slate-800">成本管理</h2>
        <p className="text-sm text-slate-500 mt-1">
          订单成本卡 · 公共成本分摊 · 供应商自动对账（印刷/纸张/物流）。
          {!showProfit && <span className="text-slate-400">（毛利仅老板可见）</span>}
        </p>
      </div>

      <Tabs defaultValue="cards">
        <TabsList>
          <TabsTrigger value="cards">订单成本卡</TabsTrigger>
          <TabsTrigger value="public">公共成本分摊</TabsTrigger>
          <TabsTrigger value="reconcile">对账</TabsTrigger>
        </TabsList>

        {/* ============ 订单成本卡 ============ */}
        <TabsContent value="cards">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>订单</TableHead><TableHead>产品</TableHead><TableHead>金额</TableHead>
                    <TableHead>纸张</TableHead><TableHead>外协</TableHead><TableHead>刀模</TableHead>
                    <TableHead>运费</TableHead><TableHead>计件工资</TableHead><TableHead>成本合计</TableHead>
                    <TableHead>毛利</TableHead><TableHead>状态</TableHead>
                    {isBoss && <TableHead className="w-12"></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orderRows.map(({ order }) => {
                    const live = orders.find((o) => o.id === order.id) ?? order;
                    const liveCosts = orderCosts(live);
                    const liveProfit = (live.saleAmount ?? 0) - liveCosts.total;
                    return (
                      <TableRow key={order.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSheetOrder(live)}>
                        <TableCell>
                          <button type="button" className="text-blue-600 hover:underline font-medium text-left" onClick={(e) => { e.stopPropagation(); setSheetOrder(live); }}>
                            {live.code}
                          </button>
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">{live.product}</TableCell>
                        <TableCell>{showSale && live.saleAmount != null ? fmtMoney(live.saleAmount) : '***'}</TableCell>
                        <TableCell>{fmtMoney(liveCosts.paper)}</TableCell>
                        <TableCell>{fmtMoney(liveCosts.outsource)}</TableCell>
                        <TableCell>{fmtMoney(liveCosts.knifeMold)}</TableCell>
                        <TableCell>{fmtMoney(liveCosts.freight)}</TableCell>
                        <TableCell>{fmtMoney(liveCosts.pieceWage)}</TableCell>
                        <TableCell className="font-medium">{fmtMoney(liveCosts.total)}</TableCell>
                        <TableCell className={liveProfit >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'}>
                          {showProfit ? fmtMoney(liveProfit) : <span className="text-slate-400"><EyeOff className="h-3.5 w-3.5 inline" /></span>}
                        </TableCell>
                        <TableCell>
                          {live.completed
                            ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
                            : <Badge variant="secondary">进行中</Badge>}
                        </TableCell>
                        {isBoss && (
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              title="删除订单"
                              onClick={async () => {
                                if (!confirm(`确定删除订单 ${live.code}？`)) return;
                                try {
                                  await deleteOrder(live.id);
                                  if (sheetOrder?.id === live.id) setSheetOrder(null);
                                  toast.success('已删除');
                                } catch (e) {
                                  toast.error(e instanceof Error ? e.message : '删除失败');
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-red-400" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ============ 公共成本分摊 ============ */}
        <TabsContent value="public" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-slate-500">按月录入房租/水电/折旧/管理工资/辅料，按当月订单产值占比自动分摊。</p>
            {canEdit && <Button onClick={() => setPubOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> 录入月份</Button>}
          </div>
          {publicCosts.map((pc) => {
            const total = publicCostTotal(pc);
            const alloc = allocPreview(pc.month, total);
            return (
              <Card key={pc.month}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-3">
                      <Wallet className="h-4 w-4 text-slate-500" /> {pc.month} 公共成本
                      <Badge variant="secondary">合计 {fmtMoney(total)}</Badge>
                    </span>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-500"
                        onClick={async () => {
                          if (!confirm(`确定删除 ${pc.month} 公共成本？`)) return;
                          try {
                            await deletePublicCost(pc.month);
                            toast.success('已删除');
                          } catch (e) {
                            toast.error(e instanceof Error ? e.message : '删除失败');
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 mr-1" /> 删除
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm mb-4">
                    <div className="bg-slate-50 rounded p-2.5"><div className="text-xs text-slate-400">房租</div><b>{fmtMoney(pc.rent)}</b></div>
                    <div className="bg-slate-50 rounded p-2.5"><div className="text-xs text-slate-400">水电</div><b>{fmtMoney(pc.utilities)}</b></div>
                    <div className="bg-slate-50 rounded p-2.5"><div className="text-xs text-slate-400">设备折旧</div><b>{fmtMoney(pc.depreciation)}</b></div>
                    <div className="bg-slate-50 rounded p-2.5"><div className="text-xs text-slate-400">管理工资</div><b>{fmtMoney(pc.salaries)}</b></div>
                    <div className="bg-slate-50 rounded p-2.5"><div className="text-xs text-slate-400">辅料</div><b>{fmtMoney(pc.supplies)}</b></div>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow><TableHead>分摊到订单</TableHead><TableHead>订单金额</TableHead><TableHead>产值占比</TableHead><TableHead>分摊金额</TableHead></TableRow>
                    </TableHeader>
                    <TableBody>
                      {alloc.map((a) => (
                        <TableRow key={a.code}>
                          <TableCell className="font-medium">{a.code}</TableCell>
                          <TableCell>{showSale && a.sale != null ? fmtMoney(a.sale) : '***'}</TableCell>
                          <TableCell>{a.share.toFixed(1)}%</TableCell>
                          <TableCell className="font-medium">{fmtMoney(a.alloc)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* ============ 对账 ============ */}
        <TabsContent value="reconcile" className="space-y-4">
          <ReconcileWorkbench />
        </TabsContent>
      </Tabs>

      {/* 录入公共成本 */}
      <Dialog open={pubOpen} onOpenChange={setPubOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>录入月度公共成本</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>月份</Label>
              <Input type="month" className="mt-1" value={pubForm.month} onChange={(e) => setPubForm({ ...pubForm, month: e.target.value })} />
            </div>
            {(['rent', 'utilities', 'depreciation', 'salaries', 'supplies'] as const).map((k) => (
              <div key={k}>
                <Label>{{ rent: '房租', utilities: '水电', depreciation: '设备折旧', salaries: '管理工资', supplies: '辅料' }[k]}（元）</Label>
                <Input type="number" className="mt-1" value={pubForm[k]} onChange={(e) => setPubForm({ ...pubForm, [k]: e.target.value })} />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPubOpen(false)}>取消</Button>
            <Button disabled={!pubForm.month} onClick={() => {
              savePublicCost({
                month: pubForm.month,
                rent: Number(pubForm.rent) || 0,
                utilities: Number(pubForm.utilities) || 0,
                depreciation: Number(pubForm.depreciation) || 0,
                salaries: Number(pubForm.salaries) || 0,
                supplies: Number(pubForm.supplies) || 0,
              });
              setPubOpen(false);
              setPubForm({ month: '', rent: '', utilities: '', depreciation: '', salaries: '', supplies: '' });
            }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 单订单成本明细抽屉 */}
      <Sheet open={!!sheetOrder} onOpenChange={(open) => { if (!open) setSheetOrder(null); }}>
        <SheetContent className="w-full sm:max-w-4xl lg:max-w-5xl overflow-y-auto p-6">
          <SheetHeader className="px-0">
            <SheetTitle>订单成本明细</SheetTitle>
          </SheetHeader>
          <div className="mt-4 min-w-0">
            {sheetOrder && user && (
              <OrderCostSheet
                order={orders.find((o) => o.id === sheetOrder.id) ?? sheetOrder}
                user={user}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
