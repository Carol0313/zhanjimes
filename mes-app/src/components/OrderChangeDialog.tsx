import { useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order } from '@/types';
import { nodeDefsFor, nodeOwnerLabel, nodeTitle } from '@/types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  order: Order;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export default function OrderChangeDialog({ order, open, onOpenChange }: Props) {
  const { createOrderChange } = useStore();
  const defs = nodeDefsFor(order.kind);
  const [summary, setSummary] = useState('');
  const [action, setAction] = useState<'notify' | 'rewind' | ''>('');
  const [rewindToKey, setRewindToKey] = useState('');
  const [appendRequirements, setAppendRequirements] = useState(true);
  const [deadline, setDeadline] = useState('');
  const [addProduct, setAddProduct] = useState(false);
  const [productName, setProductName] = useState('');
  const [productQty, setProductQty] = useState('');
  const [productBox, setProductBox] = useState('');
  const [productSize, setProductSize] = useState('');
  const [addMaterial, setAddMaterial] = useState(false);
  const [materialName, setMaterialName] = useState('');
  const [materialQty, setMaterialQty] = useState('');
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setSummary('');
    setAction('');
    setRewindToKey('');
    setAppendRequirements(true);
    setDeadline('');
    setAddProduct(false);
    setProductName('');
    setProductQty('');
    setProductBox('');
    setProductSize('');
    setAddMaterial(false);
    setMaterialName('');
    setMaterialQty('');
  };

  const submit = async () => {
    if (!summary.trim()) {
      toast.error('请写清楚变了什么');
      return;
    }
    if (action !== 'notify' && action !== 'rewind') {
      toast.error('请选择：只通知，或退回到某一环');
      return;
    }
    if (action === 'rewind' && !rewindToKey) {
      toast.error('请选择退回到哪一环');
      return;
    }
    if (addProduct && (!productName.trim() || !Number(productQty))) {
      toast.error('加产品时请填写名称和数量');
      return;
    }
    if (addMaterial && (!materialName.trim() || !Number(materialQty))) {
      toast.error('加材料时请填写名称和数量');
      return;
    }
    setSaving(true);
    try {
      await createOrderChange(order.id, {
        summary: summary.trim(),
        action,
        rewindToKey: action === 'rewind' ? rewindToKey : undefined,
        appendRequirements,
        deadline: deadline || undefined,
        product: addProduct
          ? {
              name: productName.trim(),
              quantity: Number(productQty),
              boxType: productBox.trim(),
              sizeMm: productSize.trim(),
            }
          : undefined,
        material: addMaterial
          ? { material: materialName.trim(), quantity: Number(materialQty) }
          : undefined,
      });
      toast.success(action === 'rewind' ? '变更已登记，并已退回对应环节' : '变更已登记，相关人已收到通知');
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>客户变更</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>变了什么 *</Label>
            <Textarea
              className="mt-1 min-h-[100px]"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="例：客户追加精华内衬，原内托作废；或：印刷加烫金 logo"
            />
          </div>

          <div>
            <Label className="mb-2 block">处理方式 *</Label>
            <div className="space-y-2">
              <label className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${action === 'notify' ? 'border-blue-500 bg-blue-50' : 'border-slate-200'}`}>
                <input
                  type="radio"
                  name="change-action"
                  className="mt-1"
                  checked={action === 'notify'}
                  onChange={() => setAction('notify')}
                />
                <span>
                  <span className="font-medium text-slate-800">只通知相关人</span>
                  <span className="block text-sm text-slate-500 mt-0.5">材料还没订、还来得及改时用</span>
                </span>
              </label>
              <label className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${action === 'rewind' ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}>
                <input
                  type="radio"
                  name="change-action"
                  className="mt-1"
                  checked={action === 'rewind'}
                  onChange={() => setAction('rewind')}
                />
                <span>
                  <span className="font-medium text-slate-800">退回到某一环重做</span>
                  <span className="block text-sm text-slate-500 mt-0.5">已经做过的要按新要求重来时用</span>
                </span>
              </label>
            </div>
            {action === 'rewind' && (
              <div className="mt-3">
                <Label>退回到</Label>
                <p className="text-xs text-slate-500 mt-1 mb-1.5">
                  {order.kind === 'sample'
                    ? '本单是打样短流程；大货生产单可选工艺、采购、印刷、模切、组装等全部环节。'
                    : '本单是大货生产，下列每个环节都可退回（工艺/采购/印刷/收料/模切/组装/质检/入库/发货等）。'}
                </p>
                <Select value={rewindToKey || undefined} onValueChange={setRewindToKey}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="选择要退回的环节" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {/* 以本单实际节点为准：大货=全生产链，打样=短流程 */}
                    {order.nodes.map((node, i) => {
                      const d = defs.find((x) => x.key === node.key) ?? defs[i];
                      const name = d?.name || nodeTitle(node, d);
                      const custom = (node.title || '').trim();
                      const owner = nodeOwnerLabel(node, d);
                      return (
                        <SelectItem key={node.key} value={node.key}>
                          {i + 1}. {name}
                          {custom && custom !== name ? `（${custom}）` : ''}
                          {owner ? ` · ${owner}` : ''}
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-slate-50 p-3 space-y-3">
            <div className="text-sm font-medium text-slate-700">顺手改单（选填）</div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={appendRequirements} onCheckedChange={(v) => setAppendRequirements(!!v)} />
              把本次变更追加到黄底「要求」里
            </label>
            <div>
              <Label>改交期</Label>
              <Input type="date" className="mt-1 bg-white" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={addProduct} onCheckedChange={(v) => setAddProduct(!!v)} />
              追加一个产品
            </label>
            {addProduct && (
              <div className="grid grid-cols-2 gap-2 pl-1">
                <Input className="bg-white col-span-2" placeholder="产品名称 *" value={productName} onChange={(e) => setProductName(e.target.value)} />
                <Input className="bg-white" type="number" placeholder="数量 *" value={productQty} onChange={(e) => setProductQty(e.target.value)} />
                <Input className="bg-white" placeholder="盒型" value={productBox} onChange={(e) => setProductBox(e.target.value)} />
                <Input className="bg-white col-span-2" placeholder="尺寸 mm" value={productSize} onChange={(e) => setProductSize(e.target.value)} />
              </div>
            )}
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={addMaterial} onCheckedChange={(v) => setAddMaterial(!!v)} />
              追加一条材料采购
            </label>
            {addMaterial && (
              <div className="grid grid-cols-2 gap-2 pl-1">
                <Input className="bg-white" placeholder="材料名称 *" value={materialName} onChange={(e) => setMaterialName(e.target.value)} />
                <Input className="bg-white" type="number" placeholder="数量 *" value={materialQty} onChange={(e) => setMaterialQty(e.target.value)} />
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>取消</Button>
          <Button className="bg-orange-600 hover:bg-orange-700" onClick={() => void submit()} disabled={saving}>
            {saving ? '保存中…' : '确认变更'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
