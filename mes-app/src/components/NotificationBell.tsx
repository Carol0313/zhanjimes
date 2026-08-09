import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Bell, BellRing, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '@/api/client';
import type { AppNotification } from '@/types';
import { Button } from '@/components/ui/button';

const TYPE_STYLE: Record<string, { label: string; className: string; Icon: typeof Bell }> = {
  task: { label: '待处理', className: 'bg-blue-100 text-blue-700', Icon: BellRing },
  upcoming: { label: '预告', className: 'bg-slate-100 text-slate-500', Icon: Clock },
  done: { label: '完结', className: 'bg-emerald-100 text-emerald-700', Icon: CheckCircle2 },
  overdue: { label: '逾期', className: 'bg-red-100 text-red-700', Icon: AlertCircle },
};

function fmtTime(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const p = (n: number) => String(n).padStart(2, '0');
  return sameDay ? `${p(d.getHours())}:${p(d.getMinutes())}` : `${d.getMonth() + 1}-${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function NotificationBell() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.notifications();
      setItems(r.notifications);
      setUnread(r.unread);
    } catch { /* 静默 */ }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 12000); // 12 秒轮询，岗位及时收到提醒
    return () => clearInterval(timer);
  }, [load]);

  // 点击面板外部关闭
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const openItem = async (n: AppNotification) => {
    if (!n.read) {
      await api.markNotificationRead(n.id).catch(() => undefined);
      setUnread((u) => Math.max(0, u - 1));
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    }
    setOpen(false);
    if (n.orderId) navigate(`/orders/${n.orderId}`);
  };

  const readAll = async () => {
    await api.markAllNotificationsRead().catch(() => undefined);
    setUnread(0);
    setItems((list) => list.map((x) => ({ ...x, read: true })));
  };

  return (
    <div className="relative" ref={boxRef}>
      <Button variant="ghost" size="icon" className="relative" title="通知" onClick={() => setOpen((v) => !v)}>
        <Bell className="h-5 w-5 text-slate-600" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-[min(100vw-2rem,22rem)] sm:w-96 rounded-lg border bg-white shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <span className="text-base font-semibold text-slate-700">提醒{unread > 0 ? `（${unread}）` : ''}</span>
            {unread > 0 && (
              <button className="text-sm text-blue-600 hover:underline" onClick={() => void readAll()}>
                全部已读
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 && (
              <div className="px-4 py-8 text-center text-base text-slate-400">暂无提醒</div>
            )}
            {items.map((n) => {
              const st = TYPE_STYLE[n.type] ?? TYPE_STYLE.task;
              return (
                <button
                  key={n.id}
                  onClick={() => void openItem(n)}
                  className={`w-full text-left px-4 py-3.5 border-b last:border-0 hover:bg-slate-50 transition-colors ${n.read ? 'opacity-55' : 'bg-blue-50/40'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${st.className}`}>
                      <st.Icon className="h-3.5 w-3.5" /> {st.label}
                    </span>
                    <span className="ml-auto text-xs text-slate-400">{fmtTime(n.createdAt)}</span>
                  </div>
                  <div className={`mt-2 text-base leading-snug ${n.read ? 'text-slate-500' : 'text-slate-900 font-medium'}`}>
                    {n.content}
                  </div>
                  {n.orderId && (
                    <div className="mt-1 text-sm text-blue-600">点开看详情和要求 →</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
