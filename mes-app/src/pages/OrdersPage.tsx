import { Link } from 'react-router';
import { Plus, EyeOff, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import {
  canSeeSaleAmount, canViewOrder, currentNodeDef, currentNodeIndex, fmtDate, fmtMoney, isOverdue, nodeOwnerLabel, nodeTitle,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function OrdersPage() {
  const { user, orders, deleteOrder } = useStore();

  if (!user) return null;
  const visible = orders.filter((o) => canViewOrder(user, o));
  const canCreate = ['sales', 'admin'].includes(user.role);
  const isBoss = user.role === 'admin';
  const showSale = canSeeSaleAmount(user);

  const onDelete = async (id: string, code: string) => {
    if (!confirm(`确定删除订单 ${code}？相关节点、采购、附件都会删掉，不可恢复。`)) return;
    try {
      await deleteOrder(id);
      toast.success(`已删除 ${code}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '删除失败');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">订单管理</h2>
          <p className="text-sm text-slate-500 mt-1">按你的角色可见 {visible.length} 张订单。</p>
        </div>
        {canCreate && (
          <div className="flex gap-2 flex-wrap">
            <Button asChild variant="outline" className="border-amber-300 text-amber-800 hover:bg-amber-50">
              <Link to="/orders/new?kind=sample"><Plus className="h-4 w-4 mr-1.5" /> 新建打样</Link>
            </Button>
            <Button asChild>
              <Link to="/orders/new?kind=bulk"><Plus className="h-4 w-4 mr-1.5" /> 新建大货</Link>
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>订单号</TableHead><TableHead>客户</TableHead><TableHead>产品</TableHead>
                <TableHead>数量</TableHead><TableHead>交期</TableHead><TableHead>当前环节</TableHead>
                <TableHead>负责人</TableHead><TableHead>金额</TableHead><TableHead>状态</TableHead>
                {isBoss && <TableHead className="w-12"></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((o) => {
                const def = currentNodeDef(o);
                const curNode = !o.completed ? o.nodes[currentNodeIndex(o)] : undefined;
                const overdue = isOverdue(o.deadline, o.completed);
                return (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link to={`/orders/${o.id}`} className="text-blue-600 hover:underline font-medium inline-flex items-center gap-1.5">
                        {o.code}
                        {o.kind === 'sample' && <Badge className="bg-amber-500 hover:bg-amber-500 text-[10px]">样</Badge>}
                      </Link>
                    </TableCell>
                    <TableCell>{o.customer}</TableCell>
                    <TableCell className="max-w-[180px] truncate" title={o.product}>{o.product}</TableCell>
                    <TableCell>{o.quantity.toLocaleString()} {o.unit}</TableCell>
                    <TableCell className={overdue ? 'text-red-600 font-medium' : ''}>{fmtDate(o.deadline)}</TableCell>
                    <TableCell>{o.completed ? '—' : nodeTitle(curNode, def)}</TableCell>
                    <TableCell>{o.completed ? '—' : nodeOwnerLabel(curNode, def)}</TableCell>
                    <TableCell>{showSale && o.saleAmount != null ? fmtMoney(o.saleAmount) : <span className="text-slate-400 inline-flex items-center gap-1"><EyeOff className="h-3.5 w-3.5" />***</span>}</TableCell>
                    <TableCell>
                      {o.completed
                        ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
                        : overdue ? <Badge variant="destructive">逾期</Badge> : <Badge variant="secondary">进行中</Badge>}
                    </TableCell>
                    {isBoss && (
                      <TableCell>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          title="删除订单"
                          onClick={(e) => { e.preventDefault(); void onDelete(o.id, o.code); }}
                        >
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
              {visible.length === 0 && (
                <TableRow><TableCell colSpan={isBoss ? 10 : 9} className="text-center text-slate-400 py-10">暂无可见订单</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
