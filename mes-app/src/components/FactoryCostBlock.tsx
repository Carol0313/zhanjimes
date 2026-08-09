import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order, User } from '@/types';
import { canSeePurchasePrice } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  order: Order;
  user: User;
}

export default function FactoryCostBlock({ order, user }: Props) {
  const { updateFactoryCost, addPurchaseItem } = useStore();
  const canEditQty = ['admin', 'director', 'finance'].includes(user.role);
  const canEditMoney = ['admin', 'finance'].includes(user.role);
  const showMoney = canSeePurchasePrice(user);
  const [laborHours, setLaborHours] = useState('');
  const [glueQty, setGlueQty] = useState('');
  const [glueUnit, setGlueUnit] = useState('桶');
  const [cartonQty, setCartonQty] = useState('');
  const [otherNote, setOtherNote] = useState('');
  const [greyboardUnitPrice, setGreyboardUnitPrice] = useState('');
  const [glueAmount, setGlueAmount] = useState('');
  const [cartonAmount, setCartonAmount] = useState('');
  const [otherCostAmount, setOtherCostAmount] = useState('');
  const [accName, setAccName] = useState('');
  const [accQty, setAccQty] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLaborHours(order.laborHours != null ? String(order.laborHours) : '');
    setGlueQty(order.glueQty != null ? String(order.glueQty) : '');
    setGlueUnit(order.glueUnit || '桶');
    setCartonQty(order.cartonQty != null ? String(order.cartonQty) : '');
    setOtherNote(order.otherCostNote || '');
    setGreyboardUnitPrice(order.greyboardUnitPrice != null ? String(order.greyboardUnitPrice) : '');
    setGlueAmount(order.glueAmount != null ? String(order.glueAmount) : '');
    setCartonAmount(order.cartonAmount != null ? String(order.cartonAmount) : '');
    setOtherCostAmount(order.otherCostAmount != null ? String(order.otherCostAmount) : '');
  }, [
    order.id, order.laborHours, order.glueQty, order.glueUnit, order.cartonQty, order.otherCostNote,
    order.greyboardUnitPrice, order.glueAmount, order.cartonAmount, order.otherCostAmount,
  ]);

  if (!canEditQty && !order.laborHours && !order.glueQty && !order.cartonQty && !order.otherCostNote) {
    return null;
  }

  const save = async () => {
    setSaving(true);
    try {
      await updateFactoryCost(order.id, {
        laborHours: Number(laborHours) || 0,
        glueQty: Number(glueQty) || 0,
        glueUnit: glueUnit.trim() || '桶',
        cartonQty: Number(cartonQty) || 0,
        otherCostNote: otherNote.trim(),
        ...(canEditMoney ? {
          greyboardUnitPrice: Number(greyboardUnitPrice) || 0,
          glueAmount: Number(glueAmount) || 0,
          cartonAmount: Number(cartonAmount) || 0,
          otherCostAmount: Number(otherCostAmount) || 0,
        } : {}),
      });
      toast.success('成本已保存');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const addAccessory = async () => {
    if (!accName.trim() || !Number(accQty)) {
      toast.error('请填写配件名称和数量');
      return;
    }
    try {
      await addPurchaseItem(order.id, {
        material: accName.trim(),
        quantity: Number(accQty),
        unit: '个',
        category: 'accessory',
      });
      toast.success(canEditMoney ? '已追加配件' : '已追加配件（单价由老板/财务补）');
      setAccName('');
      setAccQty('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '添加失败');
    }
  };

  const accessories = order.purchaseItems.filter((p) => p.category === 'accessory');

  return (
    <Card className="border-violet-200">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">车间成本（工时 / 用胶 / 外箱 / 配件）</CardTitle>
        <p className="text-sm text-slate-500 mt-1">
          老板、厂长可录用量与工时；老板、财务可录金额。
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <Label>生产总工时（小时）</Label>
            <Input type="number" className="mt-1" disabled={!canEditQty} value={laborHours}
              onChange={(e) => setLaborHours(e.target.value)} placeholder="0" />
          </div>
          <div>
            <Label>用胶数量</Label>
            <Input type="number" className="mt-1" disabled={!canEditQty} value={glueQty}
              onChange={(e) => setGlueQty(e.target.value)} placeholder="0" />
          </div>
          <div>
            <Label>用胶单位</Label>
            <Input className="mt-1" disabled={!canEditQty} value={glueUnit}
              onChange={(e) => setGlueUnit(e.target.value)} placeholder="桶" />
          </div>
          <div>
            <Label>外箱数量（只）</Label>
            <Input type="number" className="mt-1" disabled={!canEditQty} value={cartonQty}
              onChange={(e) => setCartonQty(e.target.value)} placeholder="0" />
          </div>
        </div>
        <div>
          <Label>其他（备注）</Label>
          <Textarea className="mt-1" disabled={!canEditQty} value={otherNote}
            onChange={(e) => setOtherNote(e.target.value)}
            placeholder="如：磁铁、吸塑、特殊配件说明…" />
        </div>

        {showMoney && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 rounded-lg border bg-slate-50 p-3">
            <div>
              <Label className="text-xs">灰板单价（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEditMoney} value={greyboardUnitPrice}
                onChange={(e) => setGreyboardUnitPrice(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">用胶金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEditMoney} value={glueAmount}
                onChange={(e) => setGlueAmount(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">外箱金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEditMoney} value={cartonAmount}
                onChange={(e) => setCartonAmount(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">其他金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEditMoney} value={otherCostAmount}
                onChange={(e) => setOtherCostAmount(e.target.value)} placeholder="0" />
            </div>
          </div>
        )}

        {canEditQty && (
          <Button size="sm" onClick={() => void save()} disabled={saving}>
            {saving ? '保存中…' : '保存成本'}
          </Button>
        )}

        <div className="border-t pt-3 space-y-2">
          <div className="text-sm font-medium text-slate-700">配件</div>
          {accessories.length > 0 && (
            <ul className="text-sm text-slate-600 space-y-1">
              {accessories.map((a) => (
                <li key={a.id}>{a.material} · {a.quantity}{a.unit}</li>
              ))}
            </ul>
          )}
          {canEditQty && (
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[8rem]">
                <Label className="text-xs">配件名称</Label>
                <Input className="mt-1" value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="吸塑托" />
              </div>
              <div className="w-24">
                <Label className="text-xs">数量</Label>
                <Input type="number" className="mt-1" value={accQty} onChange={(e) => setAccQty(e.target.value)} />
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => void addAccessory()}>追加配件</Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
