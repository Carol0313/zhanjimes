import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useStore } from '@/store/AppContext';
import { fmtMoney } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface MaterialRow { material: string; spec: string; quantity: string; unit: string; inStock: boolean }
interface ProductRow { name: string; quantity: string; unit: string; unitPrice: string }

// 常用工艺选项（勾选 + 自由补充）
const CRAFT_OPTIONS = ['四色印刷', '专色印刷', '烫金', 'UV', '覆亮膜', '覆哑膜', '压纹', '击凸'];
// 材质结构选项
const GREYBOARD_OPTIONS = ['1.5mm', '2.0mm', '2.5mm', '3.0mm'];
const LINER_OPTIONS = ['EVA', '珍珠棉', '海绵', '纸卡内托', '绸布'];
const LINER_PAPER_OPTIONS = ['贴卡纸', '贴艺术纸'];

const emptyProduct = (): ProductRow => ({ name: '', quantity: '', unit: '个', unitPrice: '' });
const emptyMaterial = (): MaterialRow => ({ material: '', spec: '', quantity: '', unit: '张', inStock: false });

// 大页面用的加大输入框样式
const BIG_INPUT = 'mt-2 h-12 text-base px-4';
const CELL_INPUT = 'h-11 text-base';

export default function NewOrderPage() {
  const { user, createOrder } = useStore();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    customer: '', saleAmount: '', deadline: '',
    specialReq: '',
  });
  // 材质与内衬（结构化，拼入 specs 供车间查看）
  const [greyboard, setGreyboard] = useState('');        // '' = 无灰板
  const [greyboardSpec, setGreyboardSpec] = useState(''); // 灰板规格/尺寸
  const [liner, setLiner] = useState('');                // '' = 无内衬
  const [linerFlock, setLinerFlock] = useState(false);   // 内衬植绒
  const [linerPaper, setLinerPaper] = useState('');      // '' 不贴 / 贴卡纸 / 贴艺术纸
  const [bagging, setBagging] = useState(false);         // 成品套袋
  const [crafts, setCrafts] = useState<string[]>([]);
  const [specsText, setSpecsText] = useState('');
  const [products, setProducts] = useState<ProductRow[]>([emptyProduct()]);
  const [materials, setMaterials] = useState<MaterialRow[]>([emptyMaterial()]);

  if (!user) return null;
  const canCreate = ['sales', 'admin'].includes(user.role);
  if (!canCreate) return <Navigate to="/orders" replace />;

  const validProducts = products.filter((p) => p.name.trim() && Number(p.quantity) > 0);
  const valid = form.customer.trim() && validProducts.length > 0 && form.deadline;

  // 任一产品行的单价/数量变化 → 总价自动汇总（仍可手改）
  const setProduct = (i: number, patch: Partial<ProductRow>) => {
    const next = products.map((p, j) => (j === i ? { ...p, ...patch } : p));
    setProducts(next);
    const t = next.reduce((s, p) => s + (Number(p.unitPrice) || 0) * (Number(p.quantity) || 0), 0);
    setForm({ ...form, saleAmount: t > 0 ? String(Math.round(t * 100) / 100) : '' });
  };

  const toggleCraft = (c: string) =>
    setCrafts((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const chipCls = (on: boolean, color: 'blue' | 'purple' | 'emerald' = 'blue') => {
    const onCls = {
      blue: 'bg-blue-600 border-blue-600 text-white',
      purple: 'bg-purple-600 border-purple-600 text-white',
      emerald: 'bg-emerald-600 border-emerald-600 text-white',
    }[color];
    const offCls = {
      blue: 'border-slate-300 text-slate-600 hover:border-blue-400 hover:text-blue-600',
      purple: 'border-slate-300 text-slate-600 hover:border-purple-400 hover:text-purple-600',
      emerald: 'border-slate-300 text-slate-600 hover:border-emerald-400 hover:text-emerald-600',
    }[color];
    return `rounded-full border px-4 py-1.5 text-sm transition-colors ${on ? onCls : offCls}`;
  };

  const submit = async () => {
    // 材质与内衬 → 结构化文本，车间照着做
    const materialParts: string[] = [];
    if (greyboard) materialParts.push(`灰板${greyboard}${greyboardSpec.trim() ? `（${greyboardSpec.trim()}）` : ''}`);
    else if (greyboardSpec.trim()) materialParts.push(greyboardSpec.trim());
    if (liner) materialParts.push(`内衬${liner}${linerFlock ? '（植绒）' : ''}`);
    if (linerPaper) materialParts.push(linerPaper);
    if (bagging) materialParts.push('成品套袋');
    const specs = [materialParts.join('，'), specsText.trim(), crafts.join('、')].filter(Boolean).join('；');
    setSubmitting(true);
    try {
      const order = await createOrder({
        customer: form.customer.trim(),
        product: validProducts.map((p) => p.name.trim()).join('、'),
        quantity: validProducts.reduce((s, p) => s + Number(p.quantity), 0),
        unit: '个',
        specs,
        // 设计稿/刀模费/运费/计件单价：下单不填，后续采购与成本管理环节关联订单录入
        designStatus: '客户提供完整稿',
        saleAmount: Number(form.saleAmount) || 0,
        specialReq: form.specialReq.trim(),
        deadline: form.deadline,
        knifeMoldFee: 0,
        freight: 0,
        freightPayer: 'zhanji',
        pieceRate: 0,
        products: validProducts.map((p) => ({
          name: p.name.trim(),
          quantity: Number(p.quantity),
          unit: p.unit || '个',
          unitPrice: Number(p.unitPrice) || 0,
        })),
        materials: materials.map((m) => ({ material: m.material, spec: m.spec, quantity: Number(m.quantity) || 0, unit: m.unit, inStock: m.inStock })),
      });
      navigate(`/orders/${order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link to="/orders"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h2 className="text-xl font-bold text-slate-800">新建订单</h2>
          <p className="text-sm text-slate-500 mt-1">填客户、产品、材质和工艺；成本费用下单不用填，后续采购与成本管理环节关联订单录入。</p>
        </div>
      </div>

      {/* 基本信息 */}
      <Card>
        <CardHeader><CardTitle className="text-base">基本信息</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-6">
          <div>
            <Label>客户名称 *</Label>
            <Input className={BIG_INPUT} value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} placeholder="如：杭州知味观食品" />
          </div>
          <div>
            <Label>交期 *</Label>
            <Input type="date" className={BIG_INPUT} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      {/* 产品明细 */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">产品明细 *（一张订单可多个产品）</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={() => setProducts([...products, emptyProduct()])}>
            <Plus className="h-4 w-4 mr-1" /> 加产品
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-3 text-sm text-slate-400 px-0.5 whitespace-nowrap">
            <span className="flex-[2]">产品名称</span>
            <span className="w-32 shrink-0">数量</span>
            <span className="w-20 shrink-0">单位</span>
            <span className="w-32 shrink-0">单价(元)</span>
            <span className="w-28 shrink-0 text-right">小计</span>
            <span className="w-11 shrink-0"></span>
          </div>
          {products.map((p, i) => {
            const sub = (Number(p.unitPrice) || 0) * (Number(p.quantity) || 0);
            return (
              <div key={i} className="flex gap-3 items-center">
                <Input className={`flex-[2] min-w-0 ${CELL_INPUT}`} placeholder={`产品${i + 1}，如：月饼礼盒`} value={p.name} onChange={(e) => setProduct(i, { name: e.target.value })} />
                <Input type="number" className={`w-32 shrink-0 ${CELL_INPUT}`} placeholder="5000" value={p.quantity} onChange={(e) => setProduct(i, { quantity: e.target.value })} />
                <Input className={`w-20 shrink-0 ${CELL_INPUT}`} value={p.unit} onChange={(e) => setProduct(i, { unit: e.target.value })} />
                <Input type="number" step="0.01" className={`w-32 shrink-0 ${CELL_INPUT}`} placeholder="6.8" value={p.unitPrice} onChange={(e) => setProduct(i, { unitPrice: e.target.value })} />
                <span className="w-28 shrink-0 text-right text-base text-slate-600">{sub > 0 ? fmtMoney(sub) : '—'}</span>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" disabled={products.length === 1}
                  onClick={() => setProducts(products.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4 text-slate-400" />
                </Button>
              </div>
            );
          })}
          <div className="flex items-center justify-end gap-3 pt-3 border-t">
            <span className="text-sm text-slate-500">订单总价（自动汇总，可改）：</span>
            <Input type="number" className="w-44 h-11 text-base" value={form.saleAmount} onChange={(e) => setForm({ ...form, saleAmount: e.target.value })} placeholder="仅授权角色可见" />
          </div>
        </CardContent>
      </Card>

      {/* 材质与内衬 */}
      <Card>
        <CardHeader><CardTitle className="text-base">材质与内衬（选清楚，车间照这个做）</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div>
            <div className="text-sm text-slate-500 mb-2">灰板厚度（不用灰板就不选）</div>
            <div className="flex flex-wrap gap-2 items-center">
              {GREYBOARD_OPTIONS.map((g) => (
                <button key={g} type="button" onClick={() => setGreyboard(greyboard === g ? '' : g)} className={chipCls(greyboard === g)}>
                  {g}
                </button>
              ))}
              {greyboard && (
                <Input className="w-80 h-10 text-sm" value={greyboardSpec} onChange={(e) => setGreyboardSpec(e.target.value)} placeholder="灰板规格/尺寸，如：1200×900 双灰" />
              )}
            </div>
          </div>

          <div>
            <div className="text-sm text-slate-500 mb-2">内衬（不要内衬就不选）</div>
            <div className="flex flex-wrap gap-2 items-center">
              {LINER_OPTIONS.map((l) => (
                <button key={l} type="button" onClick={() => setLiner(liner === l ? '' : l)} className={chipCls(liner === l)}>
                  {l}
                </button>
              ))}
              {liner && (
                <>
                  <button type="button" onClick={() => setLinerFlock(!linerFlock)} className={chipCls(linerFlock, 'purple')}>
                    植绒
                  </button>
                  {LINER_PAPER_OPTIONS.map((lp) => (
                    <button key={lp} type="button" onClick={() => setLinerPaper(linerPaper === lp ? '' : lp)} className={chipCls(linerPaper === lp, 'purple')}>
                      {lp}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-sm text-slate-500">成品包装：</div>
            <button type="button" onClick={() => setBagging(!bagging)} className={chipCls(bagging, 'emerald')}>
              成品套袋
            </button>
          </div>
        </CardContent>
      </Card>

      {/* 印刷与表面工艺 */}
      <Card>
        <CardHeader><CardTitle className="text-base">印刷与表面工艺（可多选）</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {CRAFT_OPTIONS.map((c) => (
              <button key={c} type="button" onClick={() => toggleCraft(c)} className={chipCls(crafts.includes(c))}>
                {c}
              </button>
            ))}
          </div>
          <Input className={BIG_INPUT} value={specsText} onChange={(e) => setSpecsText(e.target.value)} placeholder="面纸/尺寸/色数等补充，如：250g白卡面纸，350×250×80mm" />
        </CardContent>
      </Card>

      {/* 客户特殊要求 */}
      <Card>
        <CardHeader><CardTitle className="text-base">客户特殊要求</CardTitle></CardHeader>
        <CardContent>
          <Textarea
            className="min-h-[96px] text-base px-4 py-3"
            value={form.specialReq}
            onChange={(e) => setForm({ ...form, specialReq: e.target.value })}
            placeholder="如：盒内要加珍珠棉内托、贴防伪标、每 50 个一捆…"
          />
        </CardContent>
      </Card>

      {/* 材料需求 */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">材料需求（生成采购任务）</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={() => setMaterials([...materials, emptyMaterial()])}>
            <Plus className="h-4 w-4 mr-1" /> 加一行
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {materials.map((m, i) => (
            <div key={i} className="flex gap-3 items-center">
              <Input className={`flex-[1.4] ${CELL_INPUT}`} placeholder="材料名称" value={m.material} onChange={(e) => setMaterials(materials.map((x, j) => j === i ? { ...x, material: e.target.value } : x))} />
              <Input className={`flex-1 ${CELL_INPUT}`} placeholder="规格" value={m.spec} onChange={(e) => setMaterials(materials.map((x, j) => j === i ? { ...x, spec: e.target.value } : x))} />
              <Input type="number" className={`w-32 shrink-0 ${CELL_INPUT}`} placeholder="数量" value={m.quantity} onChange={(e) => setMaterials(materials.map((x, j) => j === i ? { ...x, quantity: e.target.value } : x))} />
              <Input className={`w-20 shrink-0 ${CELL_INPUT}`} value={m.unit} onChange={(e) => setMaterials(materials.map((x, j) => j === i ? { ...x, unit: e.target.value } : x))} />
              <button
                type="button"
                onClick={() => setMaterials(materials.map((x, j) => j === i ? { ...x, inStock: !x.inStock } : x))}
                title="有现货则无需采购，直接到回厂收料环节点数"
                className={`shrink-0 rounded-full border px-4 py-2 text-sm whitespace-nowrap transition-colors ${
                  m.inStock
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-300 text-slate-500 hover:border-emerald-400 hover:text-emerald-600'
                }`}
              >
                现货
              </button>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" disabled={materials.length === 1}
                onClick={() => setMaterials(materials.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4 text-slate-400" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <p className="text-sm text-slate-400">提交后自动生成订单编号与全流程节点计划，流转至「订单评审」（厂长）。</p>
      <div className="flex justify-end gap-3">
        <Button variant="outline" size="lg" asChild><Link to="/orders">取消</Link></Button>
        <Button size="lg" className="px-10" disabled={!valid || submitting} onClick={submit}>
          {submitting ? '创建中…' : '创建订单'}
        </Button>
      </div>
    </div>
  );
}
