import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { canViewOrder, currentNodeDef, fmtDate, isOverdue, nodeOwnerLabel, nodeTitle } from '@/types';
import type { Order } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

/** 看板分列：按当前节点归组（含独立打样单） */
const COLUMNS: { key: string; label: string; match: (o: Order) => boolean }[] = [
  { key: 'sample', label: '打样单', match: (o) => !o.completed && o.kind === 'sample' },
  { key: 'pre', label: '前期（工艺/采购）', match: (o) => !o.completed && o.kind !== 'sample' && ['entry', 'craft', 'proofing', 'purchase'].includes(currentNodeDef(o)?.key ?? '') },
  { key: 'outsource', label: '外协（印刷/烫金UV）', match: (o) => !o.completed && ['printing', 'finishing'].includes(currentNodeDef(o)?.key ?? '') },
  { key: 'receive', label: '回厂收料', match: (o) => !o.completed && currentNodeDef(o)?.key === 'receive' },
  { key: 'diecut', label: '模切', match: (o) => !o.completed && o.kind !== 'sample' && currentNodeDef(o)?.key === 'diecut' },
  { key: 'assembly', label: '流水线', match: (o) => !o.completed && currentNodeDef(o)?.key === 'assembly' },
  { key: 'qc', label: '质检 / 入库', match: (o) => !o.completed && ['qc', 'stocking'].includes(currentNodeDef(o)?.key ?? '') },
  { key: 'delivery', label: '发货', match: (o) => !o.completed && currentNodeDef(o)?.key === 'delivery' },
  { key: 'done', label: '已完结', match: (o) => o.completed },
];

function OrderCard({ order }: { order: Order }) {
  const def = currentNodeDef(order);
  const node = order.nodes.find((n) => n.status === 'pending');
  const overdue = isOverdue(order.deadline, order.completed);
  return (
    <Link to={`/orders/${order.id}`}>
      <Card className={`hover:shadow-md transition-shadow cursor-pointer ${overdue ? 'border-red-300' : ''}`}>
        <CardContent className="p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-semibold text-sm text-slate-800">{order.code}</span>
            <div className="flex gap-1">
              {order.kind === 'sample' && <Badge className="text-[10px] bg-amber-500 hover:bg-amber-500">样</Badge>}
              {overdue && <Badge variant="destructive" className="text-[10px]">逾期</Badge>}
            </div>
          </div>
          <div className="text-sm text-slate-700 mt-1 truncate">{order.product}</div>
          <div className="text-xs text-slate-400 mt-0.5 truncate">{order.customer}</div>
          <div className="flex items-center justify-between mt-2.5 text-xs">
            <span className="text-slate-500">{order.quantity.toLocaleString()} {order.unit}</span>
            <span className={overdue ? 'text-red-600 font-medium' : 'text-slate-400'}>交期 {fmtDate(order.deadline)}</span>
          </div>
          {!order.completed && def && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 rounded px-2 py-1">
              <ArrowRight className="h-3 w-3" />
              {nodeTitle(node, def)} · {nodeOwnerLabel(node, def)}
              {node?.plannedDate && <span className="ml-auto text-slate-400">{fmtDate(node.plannedDate)}</span>}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}

export default function BoardPage() {
  const { user, orders } = useStore();
  if (!user) return null;
  const visible = orders.filter((o) => canViewOrder(user, o));

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-800">订单看板</h2>
        <p className="text-sm text-slate-500 mt-1">
          全厂订单按当前环节分列（按你的角色过滤后可见 {visible.length} 张）。红色标记 = 已超交期。
        </p>
      </div>
      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4" style={{ minWidth: COLUMNS.length * 260 }}>
          {COLUMNS.map((col) => {
            const list = visible.filter(col.match);
            return (
              <div key={col.key} className="w-60 shrink-0">
                <Card className="bg-slate-200/60">
                  <CardHeader className="py-2.5 px-3.5">
                    <CardTitle className="text-sm flex items-center justify-between">
                      {col.label}
                      <Badge variant="secondary" className="text-[11px]">{list.length}</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-2.5 pb-2.5 space-y-2.5 min-h-[80px]">
                    {list.map((o) => <OrderCard key={o.id} order={o} />)}
                    {list.length === 0 && <div className="text-center text-xs text-slate-400 py-6">暂无订单</div>}
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
