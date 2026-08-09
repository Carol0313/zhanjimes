import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import {
  Building2, ClipboardList, LayoutGrid, Package, ScrollText, ShieldCheck, Truck, Wallet,
  LogOut, RotateCcw, Menu,
} from 'lucide-react';
import { useStore } from '@/store/AppContext';
import NotificationBell from '@/components/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const NAV = [
  { to: '/', label: '今天要做的', icon: ClipboardList, roles: null },
  // 看板信息多，主要给老板/厂长；车间岗位手机上少一个入口更清爽
  { to: '/board', label: '订单看板', icon: LayoutGrid, roles: ['admin', 'director', 'finance'] },
  { to: '/orders', label: '全部订单', icon: ScrollText, roles: null },
  { to: '/purchase', label: '收料', icon: Package, roles: ['admin', 'warehouse', 'director', 'finance'] },
  { to: '/cost', label: '成本', icon: Wallet, roles: ['admin', 'finance', 'director'] },
  { to: '/vendors', label: '供应商', icon: Truck, roles: ['admin'] },
  { to: '/customers', label: '客户', icon: Building2, roles: ['admin'] },
  { to: '/roles', label: '账号', icon: ShieldCheck, roles: ['admin'] },
] as const;

export default function Layout() {
  const { user, logout, orders, refresh, loading } = useStore();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  if (!user) return null;

  const activeCount = orders.filter((o) => !o.completed).length;
  const navItems = NAV.filter((n) => !n.roles || (n.roles as readonly string[]).includes(user.role));

  const navLinkClass = (isActive: boolean) =>
    `flex items-center gap-3 rounded-lg px-3 py-3.5 text-base transition-colors ${
      isActive ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  const navBlock = (onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {navItems.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === '/'}
          onClick={onNavigate}
          className={({ isActive }) => navLinkClass(isActive)}
        >
          <n.icon className="h-4 w-4" />
          {n.label}
        </NavLink>
      ))}
    </nav>
  );

  const userBlock = (
    <div className="px-4 pb-5 space-y-3">
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-slate-400 hover:text-white hover:bg-slate-800"
        onClick={() => { void refresh(); setDrawerOpen(false); }}
      >
        <RotateCcw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> 刷新数据
      </Button>
      <Separator className="bg-slate-700/60" />
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-white">{user.name}</div>
        <Button variant="ghost" size="icon" className="text-slate-400 hover:text-white hover:bg-slate-800" onClick={logout} title="退出登录">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-5 py-5">
      <img src="/logo.png" alt="展吉" className="h-9 w-auto brightness-200" />
      <div>
        <div className="text-base font-bold text-white leading-tight">展吉包装</div>
        <div className="text-xs text-slate-400">车间帮手</div>
      </div>
    </div>
  );

  const currentNav = navItems.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)));

  return (
    <div className="flex h-screen bg-slate-100 text-slate-800">
      {/* 桌面端侧边栏 */}
      <aside className="hidden md:flex w-60 shrink-0 bg-slate-900 text-slate-200 flex-col">
        {brand}
        <Separator className="bg-slate-700/60" />
        {navBlock()}
        {userBlock}
      </aside>

      {/* 主区域 */}
      <main className="flex-1 overflow-y-auto">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b bg-white px-4 md:px-6 py-3.5">
          {/* 移动端：汉堡菜单 */}
          <div className="flex items-center gap-2 md:hidden">
            <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon"><Menu className="h-5 w-5" /></Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0 bg-slate-900 border-slate-800 text-slate-200 flex flex-col">
                <SheetTitle className="sr-only">导航菜单</SheetTitle>
                {brand}
                <Separator className="bg-slate-700/60" />
                {navBlock(() => setDrawerOpen(false))}
                {userBlock}
              </SheetContent>
            </Sheet>
            <span className="text-base font-bold text-slate-800">{currentNav?.label ?? '展吉'}</span>
          </div>

          <div className="hidden md:block text-sm text-slate-500">
            进行中 <span className="font-semibold text-blue-600">{activeCount}</span> 张 ·
            <span className="font-semibold text-slate-700">{user.name}</span>
          </div>
          <div className="hidden md:flex items-center gap-3 text-xs text-slate-400">
            <NotificationBell />
          </div>

          {/* 移动端右上角：身份大一点，好认是谁 */}
          <div className="flex items-center gap-2 md:hidden">
            <NotificationBell />
            <Badge variant="secondary" className="text-sm px-2.5 py-1">{user.name}</Badge>
          </div>
        </header>
        <div className="p-4 md:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
