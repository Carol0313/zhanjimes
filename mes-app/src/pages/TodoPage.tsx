import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, Sparkles, Loader2 } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { api } from '@/api/client';
import { currentNodeDef, isMyTask, isOverdue, nodeTitle } from '@/types';
import type { Order } from '@/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** 交期写成「8月15日」，比 2026-08-15 好看 */
function shortDeadline(iso?: string): string {
  if (!iso) return '';
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  if (!m || !d) return iso.slice(0, 10);
  return `${m}月${d}日`;
}

function TaskCard({ order }: { order: Order }) {
  const def = currentNodeDef(order);
  const node = order.nodes.find((n) => n.status === 'pending');
  const overdue = isOverdue(node?.plannedDate, false) || isOverdue(order.deadline, false);
  const returned = !!node?.returned;

  return (
    <Link
      to={`/orders/${order.id}`}
      className={`block rounded-2xl border-2 bg-white p-5 shadow-sm active:scale-[0.99] transition-transform ${
        overdue || returned ? 'border-red-400 bg-red-50' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="text-2xl font-bold text-slate-900 leading-snug break-words">
          {order.product}
        </div>
        {order.kind === 'sample' && (
          <span className="shrink-0 rounded-full bg-amber-500 px-2.5 py-1 text-sm font-bold text-white">打样</span>
        )}
      </div>

      <div className="mt-3 text-xl font-semibold text-blue-700">
        要做：{nodeTitle(node, def)}
      </div>
      <div className="mt-1 text-sm text-slate-500">
        打开后看黄底「要求」，按上面做
      </div>

      {/* 只留数量 + 交期，客户名次要 */}
      <div className="mt-3 text-base text-slate-600 space-y-1">
        <div>{order.quantity.toLocaleString()} {order.unit}</div>
        <div className={overdue ? 'text-red-600 font-semibold' : ''}>
          交期 {shortDeadline(order.deadline)}
          {overdue ? ' · 已逾期' : ''}
        </div>
        {returned && (
          <div className="text-red-600 font-semibold">
            被退回来了
            {node?.returnReason ? `：${node.returnReason}` : ''}
          </div>
        )}
      </div>

      <div className="mt-5 w-full rounded-xl bg-blue-600 py-4 text-center text-xl font-bold text-white">
        去做
      </div>
    </Link>
  );
}

export default function TodoPage() {
  const { user, orders } = useStore();
  const [briefOpen, setBriefOpen] = useState(false);
  const [brief, setBrief] = useState('');
  const [briefLoading, setBriefLoading] = useState(false);
  if (!user) return null;

  const myTasks = orders.filter((o) => isMyTask(user, o));
  // 老板才看「别人手里的单」；车间人员只看自己的活
  const isBoss = user.role === 'admin';
  const waiting = isBoss ? orders.filter((o) => !o.completed && !isMyTask(user, o)) : [];
  const canBrief = isBoss || user.role === 'director';

  const loadBrief = async () => {
    setBriefOpen(true);
    setBriefLoading(true);
    try {
      const r = await api.morningBrief();
      setBrief(r.brief);
    } catch (e) {
      setBrief(e instanceof Error ? `生成失败：${e.message}` : '生成失败');
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 pb-8">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">今天要做的</h2>
          <p className="mt-1 text-base text-slate-500">
            {myTasks.length === 0 ? '暂时没有活' : `还有 ${myTasks.length} 单`}
          </p>
        </div>
        {canBrief && (
          <Button
            variant="ghost"
            size="sm"
            onClick={loadBrief}
            className="shrink-0 text-slate-500"
          >
            <Sparkles className="h-4 w-4 mr-1" /> 晨报
          </Button>
        )}
      </div>

      {myTasks.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 py-16 text-center">
          <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
          <div className="mt-4 text-2xl font-bold text-emerald-800">干完了</div>
          <div className="mt-2 text-base text-emerald-700/80">没有需要你做的单</div>
        </div>
      ) : (
        <div className="space-y-4">
          {myTasks.map((o) => (
            <TaskCard key={o.id} order={o} />
          ))}
        </div>
      )}

      {/* 仅老板：折叠式看看别人手上还有什么 */}
      {isBoss && waiting.length > 0 && (
        <details className="rounded-xl border bg-white px-4 py-3">
          <summary className="cursor-pointer text-base font-medium text-slate-600 select-none">
            别人手上的单（{waiting.length}）
          </summary>
          <ul className="mt-3 space-y-3 border-t pt-3">
            {waiting.map((o) => {
              const def = currentNodeDef(o);
              const node = o.nodes.find((n) => n.status === 'pending');
              return (
                <li key={o.id}>
                  <Link to={`/orders/${o.id}`} className="block text-base text-slate-700 active:bg-slate-50 rounded-lg py-1">
                    <span className="font-semibold">{o.product}</span>
                    <span className="text-slate-500"> · 现在：{nodeTitle(node, def)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <Dialog open={briefOpen} onOpenChange={setBriefOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-600" /> 每日晨报
            </DialogTitle>
          </DialogHeader>
          {briefLoading ? (
            <div className="flex items-center gap-2 text-slate-500 py-6 justify-center">
              <Loader2 className="h-5 w-5 animate-spin" /> 正在生成…
            </div>
          ) : (
            <div className="text-base text-slate-700 whitespace-pre-wrap leading-relaxed">{brief}</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
