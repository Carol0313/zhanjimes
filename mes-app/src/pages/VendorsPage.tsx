import { Fragment, useState } from 'react';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { VENDOR_TYPE_NAME } from '@/types';
import type { Vendor } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const TYPE_ORDER = ['printing', 'platemaking', 'stamping', 'uv', 'paper', 'knife', 'logistics', 'other'];

export default function VendorsPage() {
  const { user, vendors, createVendor, updateVendor, deleteVendor } = useStore();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('printing');
  const [contact, setContact] = useState('');
  const [note, setNote] = useState('');
  const [aliases, setAliases] = useState('');
  const [paymentDays, setPaymentDays] = useState('');

  if (!user) return null;
  if (user.role !== 'admin') {
    return <div className="text-slate-500">供应商档案仅老板（李校峰/方建柱）可维护。</div>;
  }

  const grouped = TYPE_ORDER.map((t) => ({ type: t, list: vendors.filter((v) => v.type === t) }))
    .filter((g) => g.list.length > 0);
  const knownTypes = new Set(TYPE_ORDER);
  const others = vendors.filter((v) => !knownTypes.has(v.type));
  if (others.length > 0) grouped.push({ type: 'other', list: others });

  const openCreate = () => {
    setEditing(null); setName(''); setType('printing'); setContact(''); setNote(''); setAliases(''); setPaymentDays('');
    setOpen(true);
  };
  const openEdit = (v: Vendor) => {
    setEditing(v); setName(v.name); setType(v.type); setContact(v.contact); setNote(v.note);
    setAliases(v.aliases || ''); setPaymentDays(v.paymentDays ? String(v.paymentDays) : '');
    setOpen(true);
  };
  const save = async () => {
    const patch = {
      name: name.trim(),
      type,
      contact: contact.trim(),
      note: note.trim(),
      aliases: aliases.trim(),
      paymentDays: Number(paymentDays) || 0,
    };
    if (editing) await updateVendor(editing.id, patch);
    else await createVendor(patch);
    setOpen(false);
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">供应商管理</h2>
          <p className="text-sm text-slate-500 mt-1">
            固定协作厂档案。外发印刷/烫金/UV、纸张采购、发货物流都从这里选择；可填别名与账期天数，方便自动对账提醒。
          </p>
        </div>
        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1.5" /> 新增供应商</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead><TableHead>类型</TableHead>
                <TableHead>账期</TableHead><TableHead>别名</TableHead>
                <TableHead>联系方式</TableHead><TableHead>备注</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {grouped.map((g) => (
                <Fragment key={g.type}>
                  <TableRow className="bg-slate-50 hover:bg-slate-50">
                    <TableCell colSpan={7} className="py-2 text-xs font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5" />{VENDOR_TYPE_NAME[g.type] ?? g.type}（{g.list.length}）</span>
                    </TableCell>
                  </TableRow>
                  {g.list.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-medium">{v.name}</TableCell>
                      <TableCell><Badge variant="secondary">{VENDOR_TYPE_NAME[v.type] ?? v.type}</Badge></TableCell>
                      <TableCell className="text-slate-500">{v.paymentDays ? `${v.paymentDays}天` : '—'}</TableCell>
                      <TableCell className="text-slate-500 text-xs max-w-[120px] truncate">{v.aliases || '—'}</TableCell>
                      <TableCell className="text-slate-500">{v.contact || '—'}</TableCell>
                      <TableCell className="text-slate-500">{v.note || '—'}</TableCell>
                      <TableCell>
                        <div className="flex gap-1 justify-end">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(v)}><Pencil className="h-4 w-4 text-slate-500" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => { if (confirm(`确定删除「${v.name}」？历史订单上的记录不受影响。`)) void deleteVendor(v.id); }}>
                            <Trash2 className="h-4 w-4 text-red-400" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))}
              {vendors.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-slate-400 py-10">暂无供应商，点右上角新增</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? '编辑供应商' : '新增供应商'}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>名称 *</Label>
              <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="如：宏图印刷厂" />
            </div>
            <div>
              <Label>类型 *</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPE_ORDER.map((t) => (
                    <SelectItem key={t} value={t}>{VENDOR_TYPE_NAME[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>联系方式</Label>
              <Input className="mt-1.5" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="电话/微信（可选）" />
            </div>
            <div>
              <Label>别名（对账匹配，逗号分隔）</Label>
              <Input className="mt-1.5" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="如：华裕,华裕印刷" />
            </div>
            <div>
              <Label>账期天数</Label>
              <Input type="number" className="mt-1.5" value={paymentDays} onChange={(e) => setPaymentDays(e.target.value)} placeholder="如 30；0=不提醒" />
            </div>
            <div>
              <Label>备注</Label>
              <Input className="mt-1.5" value={note} onChange={(e) => setNote(e.target.value)} placeholder="如：协议价按张计费、月结（可选）" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>取消</Button>
            <Button disabled={!name.trim()} onClick={() => void save()}>{editing ? '保存' : '新增'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
