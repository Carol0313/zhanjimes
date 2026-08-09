import { useState } from 'react';
import { useNavigate } from 'react-router';
import { KeyRound, Loader2, UserRound } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Login() {
  const { login } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const doLogin = async () => {
    if (!name.trim() || !password) return;
    setBusy(true);
    setError('');
    try {
      await login(name.trim(), password);
      navigate('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : '登录失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* 品牌区 */}
        <div className="flex flex-col items-center mb-8">
          <img src="/logo.png" alt="展吉包装" className="h-24 w-auto" />
          <h1 className="text-[26px] font-bold text-blue-700 mt-4 tracking-wide">展你所想 · 包你满意</h1>
          <p className="text-sm text-slate-400 mt-1.5">展吉包装 MES · 生产协同系统</p>
        </div>

        {/* 登录卡片 */}
        <Card className="shadow-xl shadow-slate-200/60 border-slate-200">
          <CardContent className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-slate-600">用户名</Label>
              <div className="relative">
                <UserRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => { setName(e.target.value); setError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && doLogin()}
                  placeholder="请输入姓名"
                  autoFocus
                  className="pl-9 h-11 bg-slate-50 border-slate-200 focus-visible:ring-blue-500"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-slate-600">密码</Label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && doLogin()}
                  placeholder="请输入密码"
                  className="pl-9 h-11 bg-slate-50 border-slate-200 focus-visible:ring-blue-500"
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
                {error}
              </div>
            )}

            <Button
              onClick={doLogin}
              disabled={!name.trim() || !password || busy}
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-base"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : '登 录'}
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-400 mt-6">
          展吉包装 · 生产协同系统
        </p>
      </div>
    </div>
  );
}
