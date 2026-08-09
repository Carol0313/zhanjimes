import { useState } from 'react';
import { Building2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { fmtDate } from '@/types';
import type { Customer } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function CustomersPage() {
  const { user, customers, createCustomer, updateCustomer, deleteCustomer } = useStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: '', contact: '', phone: '', address: '', invoiceInfo: '', note: '' });

  if (!user) return null;
  // 客户资料涉及生意核心信息：仅老板（李校峰/方建柱）可查阅与维护
  if (user.role !== 'admin') {
    return <div className="text-slate-500">客户信息仅老板（李校峰/方建柱）可查阅与维护。</div>;
  }

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', contact: '', phone: '', address: '', invoiceInfo: '', note: '' });
    setOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({ name: c.name, contact: c.contact, phone: c.phone, address: c.address, invoiceInfo: c.invoiceInfo || '', note: c.note });
    setOpen(true);
  };
  const save = async () => {
    const payload = {
      name: form.name.trim(), contact: form.contact.trim(), phone: form.phone.trim(),
      address: form.address.trim(), invoiceInfo: form.invoiceInfo.trim(), note: form.note.trim(),
    };
    if (editing) await updateCustomer(editing.id, payload);
    else await createCustomer(payload);
    setOpen(false);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">客户信息管理</h2>
          <p className="text-sm text-slate-500 mt-1">
            客户档案仅老板可查阅与维护。下单时填的新客户会自动建档，来这里补全联系方式与备注。
          </p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1.5" /> 新增客户</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>客户名称</TableHead><TableHead>联系人</TableHead><TableHead>电话/微信</TableHead>
                <TableHead>地址</TableHead><TableHead>订单数</TableHead><TableHead>最近下单</TableHead>
                <TableHead>开票资料</TableHead><TableHead>备注</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4 text-slate-400" />{c.name}</span>
                  </TableCell>
                  <TableCell className="text-slate-600">{c.contact || '—'}</TableCell>
                  <TableCell className="text-slate-600">{c.phone || '—'}</TableCell>
                  <TableCell className="text-slate-500 max-w-[160px] truncate">{c.address || '—'}</TableCell>
                  <TableCell>{c.orderCount ?? 0} 张</TableCell>
                  <TableCell className="text-slate-500">{c.lastOrderAt ? fmtDate(c.lastOrderAt) : '—'}</TableCell>
                  <TableCell className="text-slate-500 max-w-[180px] truncate" title={c.invoiceInfo}>
                    {c.invoiceInfo ? c.invoiceInfo.split('\n')[0] : '—'}
                  </TableCell>
                  <TableCell className="text-slate-500 max-w-[180px] truncate" title={c.note}>{c.note || '—'}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 justify-end">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4 text-slate-500" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => { if (confirm(`确定删除客户「${c.name}」？历史订单不受影响。`)) void deleteCustomer(c.id); }}>
                        <Trash2 className="h-4 w-4 text-red-400" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {customers.length === 0 && (
                <TableRow><TableCell colSpan={9} className="text-center text-slate-400 py-10">暂无客户档案，下单时会自动建档</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? '编辑客户' : '新增客户'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>客户名称 *</Label>
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="如：杭州知味观食品" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>联系人</Label>
                <Input className="mt-1.5" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
              </div>
              <div>
                <Label>电话/微信</Label>
                <Input className="mt-1.5" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>地址</Label>
              <Input className="mt-1.5" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="发货常用地址" />
            </div>
            <div>
              <Label>开票资料</Label>
              <Textarea
                className="mt-1.5"
                rows={3}
                value={form.invoiceInfo}
                onChange={(e) => setForm({ ...form, invoiceInfo: e.target.value })}
                placeholder={'开票抬头：\n税号：\n开户行及账号：\n地址电话：'}
              />
            </div>
            <div>
              <Label>备注</Label>
              <Textarea className="mt-1.5" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="合作习惯、账期、特殊要求等" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>取消</Button>
            <Button disabled={!form.name.trim()} onClick={() => void save()}>{editing ? '保存' : '新增'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
