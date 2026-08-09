import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, EyeOff, Plus, Trash2, Wallet } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import {
  canSeeProfit, canSeeSaleAmount, fmtMoney, orderCosts, publicCostTotal,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function CostPage() {
  const { user, orders, publicCosts, statements, savePublicCost, addStatement, deleteStatement } = useStore();
  const [pubOpen, setPubOpen] = useState(false);
  const [pubForm, setPubForm] = useState({ month: '', rent: '', utilities: '', depreciation: '', salaries: '', supplies: '' });
  const [stmtOpen, setStmtOpen] = useState(false);
  const [stmtForm, setStmtForm] = useState({ vendor: '', month: '', amount: '' });

  const orderRows = useMemo(() => orders.map((o) => ({ order: o, costs: orderCosts(o) })), [orders]);

  // 外协费用按 协作厂+月份 汇总（系统记录）
  const outsourceGroups = useMemo(() => {
    const map = new Map<string, { vendor: string; month: string; system: number; refs: string[] }>();
    orders.forEach((o) => {
      o.nodes.forEach((n) => {
        if (!n.vendor || !n.outsourceFee) return;
        const month = (n.completedAt ?? n.plannedDate ?? '').slice(0, 7) || '未定';
        const key = `${n.vendor}|${month}`;
        const g = map.get(key) ?? { vendor: n.vendor, month, system: 0, refs: [] };
        g.system += n.outsourceFee;
        g.refs.push(o.code);
        map.set(key, g);
      });
    });
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
  }, [orders]);

  if (!user) return null;
  const showSale = canSeeSaleAmount(user);
  const showProfit = canSeeProfit(user);
  const canEdit = ['admin', 'finance'].includes(user.role);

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
    <div className="space-y-5 max-w-6xl">
      <div>
        <h2 className="text-xl font-bold text-slate-800">成本管理</h2>
        <p className="text-sm text-slate-500 mt-1">
          专属成本五项自动归集（纸张/外协/刀模/运费/计件工资）+ 公共成本按产值占比分摊 + 对账单核对。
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
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orderRows.map(({ order, costs }) => {
                    const profit = (order.saleAmount ?? 0) - costs.total;
                    return (
                      <TableRow key={order.id}>
                        <TableCell><Link to={`/orders/${order.id}`} className="text-blue-600 hover:underline font-medium">{order.code}</Link></TableCell>
                        <TableCell className="max-w-[150px] truncate">{order.product}</TableCell>
                        <TableCell>{showSale && order.saleAmount != null ? fmtMoney(order.saleAmount) : '***'}</TableCell>
                        <TableCell>{fmtMoney(costs.paper)}</TableCell>
                        <TableCell>{fmtMoney(costs.outsource)}</TableCell>
                        <TableCell>{fmtMoney(costs.knifeMold)}</TableCell>
                        <TableCell>{fmtMoney(costs.freight)}</TableCell>
                        <TableCell>{fmtMoney(costs.pieceWage)}</TableCell>
                        <TableCell className="font-medium">{fmtMoney(costs.total)}</TableCell>
                        <TableCell className={profit >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'}>
                          {showProfit ? fmtMoney(profit) : <span className="text-slate-400"><EyeOff className="h-3.5 w-3.5 inline" /></span>}
                        </TableCell>
                        <TableCell>
                          {order.completed
                            ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
                            : <Badge variant="secondary">进行中</Badge>}
                        </TableCell>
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
                  <CardTitle className="text-base flex items-center gap-3">
                    <Wallet className="h-4 w-4 text-slate-500" /> {pc.month} 公共成本
                    <Badge variant="secondary">合计 {fmtMoney(total)}</Badge>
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
          <div className="flex justify-between items-center">
            <p className="text-sm text-slate-500">外协/物流对账单金额 vs 系统记录，有出入自动标红。</p>
            {canEdit && <Button onClick={() => setStmtOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> 录入对账单</Button>}
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>协作厂</TableHead><TableHead>月份</TableHead><TableHead>系统记录</TableHead>
                    <TableHead>对账单金额</TableHead><TableHead>差异</TableHead><TableHead>涉及订单</TableHead><TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outsourceGroups.map((g) => {
                    const stmt = statements.find((s) => s.vendor === g.vendor && s.month === g.month);
                    const diff = stmt ? stmt.statementAmount - g.system : null;
                    return (
                      <TableRow key={`${g.vendor}-${g.month}`} className={diff !== null && diff !== 0 ? 'bg-red-50' : ''}>
                        <TableCell className="font-medium">{g.vendor}</TableCell>
                        <TableCell>{g.month}</TableCell>
                        <TableCell>{fmtMoney(g.system)}</TableCell>
                        <TableCell>{stmt ? fmtMoney(stmt.statementAmount) : <span className="text-slate-400">未录入</span>}</TableCell>
                        <TableCell>
                          {diff === null ? <span className="text-slate-400">—</span>
                            : diff === 0 ? <Badge className="bg-emerald-600 hover:bg-emerald-600">一致</Badge>
                            : <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> {diff > 0 ? '+' : ''}{fmtMoney(diff).replace('¥', '¥')}</Badge>}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{g.refs.join('、')}</TableCell>
                        <TableCell>
                          {stmt && canEdit && (
                            <Button variant="ghost" size="icon" onClick={() => deleteStatement(stmt.id)}>
                              <Trash2 className="h-4 w-4 text-slate-400" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {outsourceGroups.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-slate-400 py-8">暂无外协费用记录</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
          <p className="text-xs text-slate-400">提示：跨越物流账单可按同样方式核对——录入对账单时供应商填「跨越物流」即可（发货运费功能随发货环节记录）。</p>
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

      {/* 录入对账单 */}
      <Dialog open={stmtOpen} onOpenChange={setStmtOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>录入对账单</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>协作厂 / 物流</Label>
              <Input className="mt-1" value={stmtForm.vendor} onChange={(e) => setStmtForm({ ...stmtForm, vendor: e.target.value })} placeholder="如：宏图印刷厂 / 跨越物流" />
            </div>
            <div>
              <Label>账单月份</Label>
              <Input type="month" className="mt-1" value={stmtForm.month} onChange={(e) => setStmtForm({ ...stmtForm, month: e.target.value })} />
            </div>
            <div>
              <Label>对账单金额（元）</Label>
              <Input type="number" className="mt-1" value={stmtForm.amount} onChange={(e) => setStmtForm({ ...stmtForm, amount: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStmtOpen(false)}>取消</Button>
            <Button disabled={!stmtForm.vendor.trim() || !stmtForm.month || !stmtForm.amount} onClick={() => {
              addStatement({ vendor: stmtForm.vendor.trim(), month: stmtForm.month, statementAmount: Number(stmtForm.amount) });
              setStmtOpen(false);
              setStmtForm({ vendor: '', month: '', amount: '' });
            }}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
