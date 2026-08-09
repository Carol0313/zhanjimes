import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, ArrowRight, CheckCircle2, Undo2, Sparkles, Loader2 } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { api } from '@/api/client';
import { currentNodeDef, fmtDate, isMyTask, isOverdue, NODE_DEFS } from '@/types';
import type { Order } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';

function TaskCard({ order }: { order: Order }) {
  const def = currentNodeDef(order);
  const node = order.nodes.find((n) => n.status === 'pending');
  const overdue = isOverdue(node?.plannedDate, false) || isOverdue(order.deadline, false);
  const idx = NODE_DEFS.findIndex((d) => d.key === def?.key);
  const nextDef = NODE_DEFS[idx + 1];

  return (
    <Card className={overdue ? 'border-red-300 bg-red-50/40' : ''}>
      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-800">{order.code}</span>
            <span className="text-sm text-slate-600 truncate">{order.product}</span>
            {node?.returned && (
              <Badge variant="destructive" className="gap-1"><Undo2 className="h-3 w-3" /> 已退回</Badge>
            )}
            {overdue && (
              <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> 逾期</Badge>
            )}
          </div>
          <div className="text-xs text-slate-500 mt-1.5 space-x-3">
            <span>客户：{order.customer}</span>
            <span>数量：{order.quantity.toLocaleString()} {order.unit}</span>
            <span>交期：{fmtDate(order.deadline)}</span>
          </div>
          {node?.returned && node.returnReason && (
            <div className="text-xs text-red-600 mt-1">退回原因：{node.returnReason}</div>
          )}
        </div>
        <div className="text-center shrink-0">
          <div className="text-xs text-slate-400">待我处理</div>
          <Badge className="mt-1 bg-blue-600 hover:bg-blue-600">{def?.name}</Badge>
          <div className="text-[11px] text-slate-400 mt-1">计划 {fmtDate(node?.plannedDate)}</div>
        </div>
        {nextDef && (
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
            <ArrowRight className="h-3.5 w-3.5" />
            下一环：{nextDef.name}（{nextDef.ownerLabel}）
          </div>
        )}
        <Button asChild size="sm" className="shrink-0">
          <Link to={`/orders/${order.id}`}>去处理</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export default function TodoPage() {
  const { user, orders } = useStore();
  const [briefOpen, setBriefOpen] = useState(false);
  const [brief, setBrief] = useState('');
  const [briefLoading, setBriefLoading] = useState(false);
  if (!user) return null;

  const myTasks = orders.filter((o) => isMyTask(user, o));
  const waiting = orders.filter((o) => !o.completed && !isMyTask(user, o));
  const canBrief = ['admin', 'director'].includes(user.role);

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
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            我的待办
            {myTasks.length > 0 && <Badge className="bg-blue-600 hover:bg-blue-600">{myTasks.length}</Badge>}
          </h2>
          {canBrief && (
            <Button variant="outline" size="sm" onClick={loadBrief} className="text-purple-700 border-purple-200 hover:bg-purple-50">
              <Sparkles className="h-4 w-4 mr-1.5" /> AI 晨报
            </Button>
          )}
        </div>
        <p className="text-sm text-slate-500 mt-1">
          需要你处理的订单节点，完成后系统自动流转给下一环节负责人。
        </p>
      </div>

      {myTasks.length === 0 ? (
        <Card>
          <Empty className="py-10">
            <EmptyHeader>
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
              <EmptyTitle>太棒了，暂无待办</EmptyTitle>
              <EmptyDescription>当前没有流转到你岗位的订单节点</EmptyDescription>
            </EmptyHeader>
          </Empty>
        </Card>
      ) : (
        <div className="space-y-3">
          {myTasks.map((o) => <TaskCard key={o.id} order={o} />)}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-slate-500 font-medium">
            流转中的其他订单（{waiting.length}）— 等待其他岗位处理
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="divide-y text-sm">
            {waiting.slice(0, 8).map((o) => {
              const def = currentNodeDef(o);
              return (
                <div key={o.id} className="py-2 flex items-center justify-between">
                  <Link to={`/orders/${o.id}`} className="text-blue-600 hover:underline font-medium">{o.code}</Link>
                  <span className="text-slate-600 flex-1 px-3 truncate">{o.product}</span>
                  <span className="text-xs text-slate-400">
                    当前环节：{def?.name}（{def?.ownerLabel ?? ''}）
                  </span>
                </div>
              );
            })}
            {waiting.length === 0 && <div className="py-4 text-slate-400 text-sm">没有其他流转中的订单</div>}
          </div>
        </CardContent>
      </Card>

      {/* AI 晨报对话框 */}
      <Dialog open={briefOpen} onOpenChange={setBriefOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-purple-600" /> AI 每日晨报</DialogTitle>
          </DialogHeader>
          {briefLoading ? (
            <div className="flex items-center gap-2 text-slate-500 py-6 justify-center">
              <Loader2 className="h-5 w-5 animate-spin" /> DeepSeek 正在为你生成晨报…
            </div>
          ) : (
            <div className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{brief}</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
