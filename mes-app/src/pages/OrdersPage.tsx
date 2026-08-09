import { Link } from 'react-router';
import { Plus, EyeOff } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import {
  canSeeSaleAmount, canViewOrder, currentNodeDef, fmtDate, fmtMoney, isOverdue,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function OrdersPage() {
  const { user, orders } = useStore();

  if (!user) return null;
  const visible = orders.filter((o) => canViewOrder(user, o));
  const canCreate = ['sales', 'admin'].includes(user.role);
  const showSale = canSeeSaleAmount(user);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">订单管理</h2>
          <p className="text-sm text-slate-500 mt-1">按你的角色可见 {visible.length} 张订单。</p>
        </div>
        {canCreate && (
          <Button asChild><Link to="/orders/new"><Plus className="h-4 w-4 mr-1.5" /> 新建订单</Link></Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>订单号</TableHead><TableHead>客户</TableHead><TableHead>产品</TableHead>
                <TableHead>数量</TableHead><TableHead>交期</TableHead><TableHead>当前环节</TableHead>
                <TableHead>负责岗位</TableHead><TableHead>金额</TableHead><TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((o) => {
                const def = currentNodeDef(o);
                const overdue = isOverdue(o.deadline, o.completed);
                return (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link to={`/orders/${o.id}`} className="text-blue-600 hover:underline font-medium">{o.code}</Link>
                    </TableCell>
                    <TableCell>{o.customer}</TableCell>
                    <TableCell className="max-w-[180px] truncate" title={o.product}>{o.product}</TableCell>
                    <TableCell>{o.quantity.toLocaleString()} {o.unit}</TableCell>
                    <TableCell className={overdue ? 'text-red-600 font-medium' : ''}>{fmtDate(o.deadline)}</TableCell>
                    <TableCell>{o.completed ? '—' : def?.name}</TableCell>
                    <TableCell>{o.completed ? '—' : def ? def.ownerLabel : ''}</TableCell>
                    <TableCell>{showSale && o.saleAmount != null ? fmtMoney(o.saleAmount) : <span className="text-slate-400 inline-flex items-center gap-1"><EyeOff className="h-3.5 w-3.5" />***</span>}</TableCell>
                    <TableCell>
                      {o.completed
                        ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
                        : overdue ? <Badge variant="destructive">逾期</Badge> : <Badge variant="secondary">进行中</Badge>}
                    </TableCell>
                  </TableRow>
                );
              })}
              {visible.length === 0 && (
                <TableRow><TableCell colSpan={9} className="text-center text-slate-400 py-10">暂无可见订单</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
