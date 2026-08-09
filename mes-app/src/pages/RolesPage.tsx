import { useState } from 'react';
import { KeyRound, Plus, Loader2 } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { api, ApiError } from '@/api/client';
import { ROLES } from '@/types';
import type { RoleKey } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const ROLE_KEYS = Object.keys(ROLES) as RoleKey[];

const MATRIX: { role: RoleKey; todo: string; board: string; order: string; purchase: string; price: string; cost: string }[] = [
  { role: 'admin',     todo: '✓ 全环节', board: '全部', order: '录单/工艺/外协/全部操作', purchase: '✓ 采购登记', price: '售价+底价+毛利', cost: '✓ 录入成本+毛利' },
  { role: 'director',  todo: '✓ 打样/质检', board: '全部', order: '生产方案/派工/退回', purchase: '只读', price: '售价（无底价）', cost: '✓ 工时/胶/箱用量' },
  { role: 'finance',   todo: '—', board: '全部', order: '只读', purchase: '✓ 辅料采购', price: '售价+底价（无毛利）', cost: '✓ 录入金额/对账' },
  { role: 'warehouse', todo: '✓ 收料/入库/发货', board: '相关订单', order: '点数/发货/回签', purchase: '✓ 收货确认', price: '—', cost: '—' },
  { role: 'diecut',    todo: '✓ 模切', board: '模切任务', order: '报工报数', purchase: '—', price: '—', cost: '—' },
  { role: 'line',      todo: '✓ 流水线', board: '流水线任务', order: '派工/产量记录', purchase: '—', price: '—', cost: '—' },
];

export default function RolesPage() {
  const { users, user: me, refreshAccounts } = useStore();
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  // 新增账号
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState<RoleKey>('line');
  // 重置密码
  const [pwdTarget, setPwdTarget] = useState<{ id: string; name: string } | null>(null);
  const [newPwd, setNewPwd] = useState('');

  const changeRole = async (id: string, role: string) => {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await api.updateUser(id, { role });
      await refreshAccounts();
      setNotice('权限已调整，该员工下次操作即按新权限执行');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '调整失败');
    } finally {
      setBusyId('');
    }
  };

  const addUser = async () => {
    setError('');
    try {
      const r = await api.createUser({ name: newName, role: newRole, title: newTitle });
      await refreshAccounts();
      setAddOpen(false);
      setNewName(''); setNewTitle(''); setNewRole('line');
      setNotice(`已新增 ${r.user.name}，初始密码：${r.initialPassword}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '新增失败');
    }
  };

  const resetPwd = async () => {
    if (!pwdTarget) return;
    setError('');
    try {
      await api.resetUserPassword(pwdTarget.id, newPwd);
      setPwdTarget(null);
      setNewPwd('');
      setNotice('密码已重置');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '重置失败');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-slate-800">用户与权限</h2>
          <p className="text-sm text-slate-500 mt-1">
            在这里调整每个人的角色权限、新增账号、重置密码。<b>毛利仅老板角色可见</b>（财务也不可见）。
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1.5" /> 新增账号</Button>
      </div>

      {error && <div className="rounded-md bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5">{error}</div>}
      {notice && <div className="rounded-md bg-emerald-50 border border-emerald-100 text-emerald-700 text-sm px-4 py-2.5">{notice}</div>}

      <Card>
        <CardHeader><CardTitle className="text-base">账号列表（{users.length}）— 点角色下拉即可调整</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow><TableHead>姓名</TableHead><TableHead>职责</TableHead><TableHead>角色权限</TableHead><TableHead>权限范围</TableHead><TableHead></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.name}
                    {u.id === me?.id && <Badge variant="secondary" className="ml-2 text-[10px]">我</Badge>}
                  </TableCell>
                  <TableCell className="text-sm">{u.title}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Select value={u.role} onValueChange={(v) => void changeRole(u.id, v)} disabled={busyId === u.id}>
                        <SelectTrigger className="w-28 h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ROLE_KEYS.map((rk) => (
                            <SelectItem key={rk} value={rk}>{ROLES[rk].name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {busyId === u.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                    </div>
                  </TableCell>
                  <TableCell className="text-slate-500 text-sm">{ROLES[u.role].scope}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" className="text-slate-500" onClick={() => { setPwdTarget({ id: u.id, name: u.name }); setNewPwd(''); }}>
                      <KeyRound className="h-3.5 w-3.5 mr-1" /> 重置密码
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">角色 × 功能权限矩阵</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>角色</TableHead><TableHead>待办处理</TableHead><TableHead>看板范围</TableHead>
                <TableHead>订单操作</TableHead><TableHead>采购收料</TableHead><TableHead>价格字段</TableHead><TableHead>成本</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {MATRIX.map((m) => (
                <TableRow key={m.role}>
                  <TableCell className="font-medium">{ROLES[m.role].name}</TableCell>
                  <TableCell>{m.todo}</TableCell>
                  <TableCell>{m.board}</TableCell>
                  <TableCell>{m.order}</TableCell>
                  <TableCell>{m.purchase}</TableCell>
                  <TableCell>{m.price}</TableCell>
                  <TableCell>{m.cost}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 新增账号 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增账号</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>姓名 *</Label>
              <Input className="mt-1.5" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="员工姓名，登录时用" />
            </div>
            <div>
              <Label>职责说明</Label>
              <Input className="mt-1.5" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="如：流水线线长 / 模切机长" />
            </div>
            <div>
              <Label>角色权限 *</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as RoleKey)}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLE_KEYS.map((rk) => (
                    <SelectItem key={rk} value={rk}>{ROLES[rk].name} — {ROLES[rk].scope}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-slate-400">初始密码默认 123456a，员工首次登录后可在本页由你重置。</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button disabled={!newName.trim()} onClick={() => void addUser()}>创建账号</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 重置密码 */}
      <Dialog open={!!pwdTarget} onOpenChange={(o) => !o && setPwdTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>重置 {pwdTarget?.name} 的密码</DialogTitle></DialogHeader>
          <div>
            <Label>新密码（至少 6 位）</Label>
            <Input className="mt-1.5" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="输入新密码" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwdTarget(null)}>取消</Button>
            <Button disabled={newPwd.trim().length < 6} onClick={() => void resetPwd()}>确认重置</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
