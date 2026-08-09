import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order, User } from '@/types';
import {
  canSeeProfit, canSeePurchasePrice, canSeeSaleAmount, fmtMoney, nodeDefsFor, orderCosts,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface Props {
  order: Order;
  user: User;
  /** 紧凑模式：嵌在详情页卡片内，不显示标题栏链接 */
  embedded?: boolean;
}

export default function OrderCostSheet({ order, user, embedded }: Props) {
  const { updateOrderCosts, vendors } = useStore();
  const showSale = canSeeSaleAmount(user);
  const showProfit = canSeeProfit(user);
  const showPurchase = canSeePurchasePrice(user);
  const canEdit = ['admin', 'finance'].includes(user.role);
  const logisticsVendors = vendors.filter((v) => v.type === 'logistics');

  const costs = orderCosts(order);
  const profit = order.profit ?? ((order.saleAmount ?? 0) - costs.total);
  const cut = order.nodes.find((n) => n.key === 'diecut') || order.nodes.find((n) => n.key === 'sample_make');

  const [knifeMoldFee, setKnifeMoldFee] = useState(String(order.knifeMoldFee || ''));
  const [freight, setFreight] = useState(String(order.freight || ''));
  const [freightPayer, setFreightPayer] = useState<'zhanji' | 'customer'>(order.freightPayer);
  const [freightVendor, setFreightVendor] = useState(order.freightVendor || '');
  const [pieceRate, setPieceRate] = useState(String(order.pieceRate || ''));
  const [saleAmount, setSaleAmount] = useState(
    order.saleAmount != null && order.saleAmount > 0 ? String(order.saleAmount) : '',
  );
  const [unitPrice, setUnitPrice] = useState(
    order.unitPrice != null && order.unitPrice > 0 ? String(order.unitPrice) : '',
  );
  const [greyboardUnitPrice, setGreyboardUnitPrice] = useState(
    order.greyboardUnitPrice != null ? String(order.greyboardUnitPrice) : '',
  );
  const [glueAmount, setGlueAmount] = useState(order.glueAmount != null ? String(order.glueAmount) : '');
  const [cartonAmount, setCartonAmount] = useState(order.cartonAmount != null ? String(order.cartonAmount) : '');
  const [otherCostAmount, setOtherCostAmount] = useState(
    order.otherCostAmount != null ? String(order.otherCostAmount) : '',
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setKnifeMoldFee(String(order.knifeMoldFee || ''));
    setFreight(String(order.freight || ''));
    setFreightPayer(order.freightPayer);
    setFreightVendor(order.freightVendor || '');
    setPieceRate(String(order.pieceRate || ''));
    setSaleAmount(order.saleAmount != null && order.saleAmount > 0 ? String(order.saleAmount) : '');
    setUnitPrice(order.unitPrice != null && order.unitPrice > 0 ? String(order.unitPrice) : '');
    setGreyboardUnitPrice(order.greyboardUnitPrice != null ? String(order.greyboardUnitPrice) : '');
    setGlueAmount(order.glueAmount != null ? String(order.glueAmount) : '');
    setCartonAmount(order.cartonAmount != null ? String(order.cartonAmount) : '');
    setOtherCostAmount(order.otherCostAmount != null ? String(order.otherCostAmount) : '');
  }, [
    order.id, order.knifeMoldFee, order.freight, order.freightPayer, order.freightVendor, order.pieceRate,
    order.saleAmount, order.unitPrice,
    order.greyboardUnitPrice, order.glueAmount, order.cartonAmount, order.otherCostAmount,
  ]);

  const outsourceNodes = order.nodes.filter((n) => n.vendor || (n.outsourceFee != null && n.outsourceFee > 0));

  const save = async () => {
    setSaving(true);
    try {
      await updateOrderCosts(order.id, {
        knifeMoldFee: Number(knifeMoldFee) || 0,
        freight: Number(freight) || 0,
        freightPayer,
        freightVendor,
        pieceRate: Number(pieceRate) || 0,
        greyboardUnitPrice: Number(greyboardUnitPrice) || 0,
        glueAmount: Number(glueAmount) || 0,
        cartonAmount: Number(cartonAmount) || 0,
        otherCostAmount: Number(otherCostAmount) || 0,
        ...(showSale ? {
          saleAmount: Number(saleAmount) || 0,
          unitPrice: Number(unitPrice) || 0,
        } : {}),
      });
      toast.success('成本已保存');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="font-semibold text-slate-800">{order.code} · {order.customer}</div>
            <div className="text-xs text-slate-500 mt-0.5">{order.product}</div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/orders/${order.id}`}>打开订单详情 <ExternalLink className="h-3.5 w-3.5 ml-1" /></Link>
          </Button>
        </div>
      )}

      {/* 下单时的单价 / 总价 */}
      {showSale && (
        <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-4 space-y-3">
          <h4 className="text-sm font-medium text-slate-800">订单报价（下单时的单价 / 总价）</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div>
              <div className="text-xs text-slate-500">数量</div>
              <div className="font-medium mt-0.5">{order.quantity.toLocaleString()} {order.unit}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">当前单价</div>
              <div className="font-medium mt-0.5 text-blue-800">
                {order.unitPrice != null && order.unitPrice > 0
                  ? `${fmtMoney(order.unitPrice)} / ${order.unit}`
                  : '未填'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">当前总价</div>
              <div className="font-medium mt-0.5 text-blue-800">
                {order.saleAmount != null && order.saleAmount > 0 ? fmtMoney(order.saleAmount) : '未填'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">按单价×数量</div>
              <div className="font-medium mt-0.5 text-slate-600">
                {order.unitPrice != null && order.unitPrice > 0
                  ? fmtMoney(order.unitPrice * order.quantity)
                  : '—'}
              </div>
            </div>
          </div>
          {(order.products?.length ?? 0) > 0 && (
            <div className="text-xs text-slate-600 space-y-1 border-t border-blue-100 pt-2">
              {order.products!.map((p) => (
                <div key={p.id}>
                  {p.name}：{p.quantity.toLocaleString()}{p.unit}
                  {p.unitPrice != null && p.unitPrice > 0 && (
                    <> · 单价 {fmtMoney(p.unitPrice)} · 小计 {fmtMoney(p.unitPrice * p.quantity)}</>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 开料用量（李连报）+ 灰板单价（财务） */}
      <div className="rounded-lg border bg-amber-50/50 p-4 space-y-3">
        <h4 className="text-sm font-medium text-slate-700">开料（模切报用量）</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">灰板用量</div>
            <div className="font-medium mt-0.5">
              {cut?.greyboardQty != null ? `${cut.greyboardQty} ${cut.greyboardUnit || '张'}` : '未报'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">开料用时</div>
            <div className="font-medium mt-0.5">
              {cut?.workMinutes != null ? `${cut.workMinutes} 分钟` : '未报'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">生产总工时</div>
            <div className="font-medium mt-0.5">
              {order.laborHours != null ? `${order.laborHours} 小时` : '未填'}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">用胶 / 外箱</div>
            <div className="font-medium mt-0.5">
              {order.glueQty != null ? `${order.glueQty}${order.glueUnit || '桶'}` : '—'}
              {' / '}
              {order.cartonQty != null ? `${order.cartonQty}只` : '—'}
            </div>
          </div>
        </div>
        {order.otherCostNote && (
          <div className="text-sm text-slate-600">其他备注：{order.otherCostNote}</div>
        )}
        {showPurchase && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t">
            <div>
              <Label className="text-xs">灰板单价（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={greyboardUnitPrice}
                onChange={(e) => setGreyboardUnitPrice(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">用胶金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={glueAmount}
                onChange={(e) => setGlueAmount(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">外箱金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={cartonAmount}
                onChange={(e) => setCartonAmount(e.target.value)} placeholder="0" />
            </div>
            <div>
              <Label className="text-xs">其他金额（元）</Label>
              <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={otherCostAmount}
                onChange={(e) => setOtherCostAmount(e.target.value)} placeholder="0" />
            </div>
          </div>
        )}
      </div>

      {/* 纸张/材料明细 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-medium text-slate-700">纸张/材料/配件（关联采购）</h4>
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" asChild>
            <Link to="/purchase">去采购与收料</Link>
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>材料</TableHead><TableHead>规格</TableHead><TableHead>数量</TableHead>
              {showPurchase && <TableHead>单价</TableHead>}
              {showPurchase && <TableHead>金额</TableHead>}
              <TableHead>供应商</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {order.purchaseItems.map((pi) => (
              <TableRow key={pi.id}>
                <TableCell className="font-medium">
                  {pi.material}
                  {pi.category === 'accessory' && (
                    <span className="ml-1 text-[10px] text-violet-600">配件</span>
                  )}
                </TableCell>
                <TableCell className="text-slate-500">{pi.spec || '—'}</TableCell>
                <TableCell>{pi.quantity.toLocaleString()} {pi.unit}</TableCell>
                {showPurchase && <TableCell>{pi.price ? fmtMoney(pi.price) : '—'}</TableCell>}
                {showPurchase && <TableCell>{pi.price ? fmtMoney(pi.price * pi.quantity) : '—'}</TableCell>}
                <TableCell className="text-slate-500">{showPurchase ? (pi.supplier || '待指定') : '***'}</TableCell>
              </TableRow>
            ))}
            {order.purchaseItems.length === 0 && (
              <TableRow><TableCell colSpan={showPurchase ? 6 : 4} className="text-center text-slate-400 py-4">暂无材料，可在订单详情或采购页补录</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <div className="text-xs text-slate-500 mt-1 text-right">纸张/配件小计：{fmtMoney(costs.paper)}</div>
      </div>

      {/* 外协明细 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-medium text-slate-700">外协费用（关联生产节点）</h4>
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" asChild>
            <Link to={`/orders/${order.id}`}>查看流程时间线</Link>
          </Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>环节</TableHead><TableHead>协作厂</TableHead>
              {showPurchase && <TableHead>费用</TableHead>}
              <TableHead>状态</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {outsourceNodes.map((n) => {
              const def = nodeDefsFor(order.kind).find((d) => d.key === n.key);
              return (
                <TableRow key={n.key}>
                  <TableCell className="font-medium">{def?.name ?? n.key}</TableCell>
                  <TableCell>{n.vendor || '—'}</TableCell>
                  {showPurchase && <TableCell>{n.outsourceFee != null ? fmtMoney(n.outsourceFee) : '—'}</TableCell>}
                  <TableCell className="text-slate-500">{n.status === 'done' ? '已完成' : n.status === 'skipped' ? '已跳过' : '进行中'}</TableCell>
                </TableRow>
              );
            })}
            {outsourceNodes.length === 0 && (
              <TableRow><TableCell colSpan={showPurchase ? 4 : 3} className="text-center text-slate-400 py-4">暂无外协记录（完成外发时选协作厂；费用多在对账时按对方账单挂入）</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <div className="text-xs text-slate-500 mt-1 text-right">外协小计：{fmtMoney(costs.outsource)}</div>
      </div>

      {/* 可编辑：刀模/运费/计件/售价 */}
      <div className="rounded-lg border bg-slate-50/80 p-4 space-y-3">
        <h4 className="text-sm font-medium text-slate-700">刀模 / 运费 / 计件{showSale ? ' / 单价·总价' : ''}（可补录）</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <Label className="text-xs">刀模费（元）</Label>
            <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={knifeMoldFee}
              onChange={(e) => setKnifeMoldFee(e.target.value)} placeholder="0" />
          </div>
          <div>
            <Label className="text-xs">运费（元）</Label>
            <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={freight}
              onChange={(e) => setFreight(e.target.value)} placeholder="0" />
          </div>
          <div>
            <Label className="text-xs">运费承担</Label>
            <Select value={freightPayer} disabled={!canEdit} onValueChange={(v) => setFreightPayer(v as 'zhanji' | 'customer')}>
              <SelectTrigger className="mt-1 bg-white"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="zhanji">展吉付（计入成本）</SelectItem>
                <SelectItem value="customer">客户付（不计入）</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">物流商（对账）</Label>
            <Select
              value={freightVendor || '__none'}
              disabled={!canEdit}
              onValueChange={(v) => setFreightVendor(v === '__none' ? '' : v)}
            >
              <SelectTrigger className="mt-1 bg-white"><SelectValue placeholder="选物流" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">未指定</SelectItem>
                {logisticsVendors.map((v) => (
                  <SelectItem key={v.id} value={v.name}>{v.name}</SelectItem>
                ))}
                {freightVendor && !logisticsVendors.some((v) => v.name === freightVendor) && (
                  <SelectItem value={freightVendor}>{freightVendor}</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">计件单价（元/{order.unit}）</Label>
            <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={pieceRate}
              onChange={(e) => setPieceRate(e.target.value)} placeholder="0" />
          </div>
          {showSale && (
            <>
              <div>
                <Label className="text-xs">订单单价（元/{order.unit}）</Label>
                <Input type="number" step="0.01" className="mt-1 bg-white" disabled={!canEdit} value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)} placeholder="下单单价，可补" />
              </div>
              <div>
                <Label className="text-xs">订单总价（元）</Label>
                <Input type="number" className="mt-1 bg-white" disabled={!canEdit} value={saleAmount}
                  onChange={(e) => setSaleAmount(e.target.value)} placeholder="下单总价，可补" />
              </div>
            </>
          )}
        </div>
        {showSale && canEdit && (
          <p className="text-xs text-slate-400">
            改单价后可点下方用「单价×数量」填总价：
            <button
              type="button"
              className="text-blue-600 underline ml-1"
              onClick={() => {
                const up = Number(unitPrice) || 0;
                if (up > 0) setSaleAmount(String(Math.round(up * order.quantity * 100) / 100));
              }}
            >
              按单价×数量填总价
            </button>
          </p>
        )}
        {canEdit && (
          <Button size="sm" onClick={() => void save()} disabled={saving}>
            <Save className="h-3.5 w-3.5 mr-1.5" /> {saving ? '保存中…' : '保存成本字段'}
          </Button>
        )}
        {!canEdit && <p className="text-xs text-slate-400">老板、财务可编辑金额；厂长可在上方车间成本录用量</p>}
      </div>

      {/* 汇总 */}
      <div className="flex flex-wrap items-center gap-4 text-sm border-t pt-3">
        <span>纸张/配件 <b>{fmtMoney(costs.paper)}</b></span>
        <span>灰板 <b>{fmtMoney(costs.greyboard)}</b></span>
        <span>外协 <b>{fmtMoney(costs.outsource)}</b></span>
        <span>刀模 <b>{fmtMoney(costs.knifeMold)}</b></span>
        <span>运费 <b>{fmtMoney(costs.freight)}</b></span>
        <span>计件 <b>{fmtMoney(costs.pieceWage)}</b></span>
        <span>胶 <b>{fmtMoney(costs.glue)}</b></span>
        <span>外箱 <b>{fmtMoney(costs.carton)}</b></span>
        <span>其他 <b>{fmtMoney(costs.other)}</b></span>
        <span className="font-medium">合计 <b>{fmtMoney(costs.total)}</b></span>
        {showSale && (
          <>
            <span>单价 <b>{order.unitPrice != null && order.unitPrice > 0 ? fmtMoney(order.unitPrice) : '—'}</b></span>
            <span>总价 <b>{fmtMoney(order.saleAmount ?? 0)}</b></span>
          </>
        )}
        {showProfit && (
          <span className={profit >= 0 ? 'text-emerald-600' : 'text-red-600'}>
            毛利 <b>{fmtMoney(profit)}</b>（未含公共分摊）
          </span>
        )}
      </div>
    </div>
  );
}
