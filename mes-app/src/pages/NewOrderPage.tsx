import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, Plus, Trash2, Package, FlaskConical } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { OrderKind } from '@/types';
import { fmtMoney } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface MaterialRow { material: string; spec: string; quantity: string; unit: string; inStock: boolean }
interface ProductRow { name: string; boxType: string; sizeMm: string; quantity: string; unit: string; unitPrice: string }

const CRAFT_OPTIONS = ['四色印刷', '专色印刷', '烫金', 'UV', '覆亮膜', '覆哑膜', '压纹', '击凸'];
const GREYBOARD_OPTIONS = ['1.5mm', '2.0mm', '2.5mm', '3.0mm'];
const LINER_OPTIONS = ['EVA', '珍珠棉', '海绵', '纸卡内托', '绸布'];
const LINER_PAPER_OPTIONS = ['贴卡纸', '贴艺术纸'];

const emptyProduct = (): ProductRow => ({ name: '', boxType: '', sizeMm: '', quantity: '', unit: '个', unitPrice: '' });
const emptyMaterial = (): MaterialRow => ({ material: '', spec: '', quantity: '', unit: '张', inStock: false });

const BIG_INPUT = 'mt-2 h-12 text-base px-4';
const CELL_INPUT = 'h-11 text-base';

export default function NewOrderPage() {
  const { user, createOrder } = useStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialKind = params.get('kind') === 'sample' ? 'sample' as const : params.get('kind') === 'bulk' ? 'bulk' as const : null;

  const [kind, setKind] = useState<OrderKind | null>(initialKind);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    customer: '', saleAmount: '', deadline: '',
    specialReq: '', requirements: '',
  });
  const [greyboard, setGreyboard] = useState('');
  const [greyboardSpec, setGreyboardSpec] = useState('');
  const [liner, setLiner] = useState('');
  const [linerFlock, setLinerFlock] = useState(false);
  const [linerPaper, setLinerPaper] = useState('');
  const [bagging, setBagging] = useState(false);
  const [crafts, setCrafts] = useState<string[]>([]);
  const [specsText, setSpecsText] = useState('');
  const [products, setProducts] = useState<ProductRow[]>([emptyProduct()]);
  const [materials, setMaterials] = useState<MaterialRow[]>([emptyMaterial()]);

  if (!user) return null;
  const canCreate = ['sales', 'admin'].includes(user.role);
  if (!canCreate) return <Navigate to="/orders" replace />;

  const validProducts = products.filter((p) => p.name.trim() && Number(p.quantity) > 0);
  const reqText = form.requirements.trim() || form.specialReq.trim();
  const valid = form.customer.trim()
    && validProducts.length > 0
    && form.deadline
    && (kind !== 'sample' || !!reqText);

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

  const buildSpecs = () => {
    const materialParts: string[] = [];
    if (greyboard) materialParts.push(`灰板${greyboard}${greyboardSpec.trim() ? `（${greyboardSpec.trim()}）` : ''}`);
    else if (greyboardSpec.trim()) materialParts.push(greyboardSpec.trim());
    if (liner) materialParts.push(`内衬${liner}${linerFlock ? '（植绒）' : ''}`);
    if (linerPaper) materialParts.push(linerPaper);
    if (bagging) materialParts.push('成品套袋');
    return [materialParts.join('，'), specsText.trim(), crafts.join('、')].filter(Boolean).join('；');
  };

  const submit = async () => {
    if (!kind) return;
    setSubmitting(true);
    try {
      const order = await createOrder({
        kind,
        customer: form.customer.trim(),
        product: validProducts.map((p) => p.name.trim()).join('、'),
        quantity: validProducts.reduce((s, p) => s + Number(p.quantity), 0),
        unit: validProducts[0]?.unit || '个',
        specs: buildSpecs(),
        designStatus: '客户提供完整稿',
        saleAmount: Number(form.saleAmount) || 0,
        specialReq: form.specialReq.trim(),
        requirements: reqText,
        deadline: form.deadline,
        knifeMoldFee: 0,
        freight: 0,
        freightPayer: 'zhanji',
        pieceRate: 0,
        products: validProducts.map((p) => ({
          name: p.name.trim(),
          boxType: p.boxType.trim(),
          sizeMm: p.sizeMm.trim(),
          quantity: Number(p.quantity),
          unit: p.unit || '个',
          unitPrice: Number(p.unitPrice) || 0,
        })),
        materials: kind === 'sample'
          ? []
          : materials.map((m) => ({ material: m.material, spec: m.spec, quantity: Number(m.quantity) || 0, unit: m.unit, inStock: m.inStock })),
      });
      toast.success(kind === 'sample' ? '打样已发起，请分配各环节' : '大货订单已保存');
      navigate(kind === 'sample' ? `/orders/${order.id}?assign=1` : `/orders/${order.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  // —— 第一步：选大货还是打样 ——
  if (!kind) {
    return (
      <div className="max-w-lg mx-auto space-y-6 pb-10">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link to="/orders"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h2 className="text-xl font-bold text-slate-800">新建什么？</h2>
            <p className="text-sm text-slate-500 mt-1">先选类型。打样和大货流程不一样，要求写进详情，别人不用再问你。</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setKind('bulk')}
          className="w-full rounded-2xl border-2 border-slate-200 bg-white p-6 text-left hover:border-blue-500 hover:bg-blue-50/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3"><Package className="h-7 w-7 text-blue-700" /></div>
            <div>
              <div className="text-xl font-bold text-slate-900">做大货</div>
              <div className="text-sm text-slate-500 mt-1">完整生产：工艺 → 采购 → 外协 → 模切 → 流水线 → 发货</div>
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setKind('sample')}
          className="w-full rounded-2xl border-2 border-amber-200 bg-amber-50/50 p-6 text-left hover:border-amber-500 hover:bg-amber-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-amber-100 p-3"><FlaskConical className="h-7 w-7 text-amber-700" /></div>
            <div>
              <div className="text-xl font-bold text-slate-900">先打样</div>
              <div className="text-sm text-slate-500 mt-1">短流程：写要求 → 安排 → 做样 → 确认寄出</div>
            </div>
          </div>
        </button>
      </div>
    );
  }

  const isSample = kind === 'sample';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-10">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => setKind(null)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            {isSample ? '新建打样' : '新建大货订单'}
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${isSample ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}>
              {isSample ? '样' : '货'}
            </span>
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {isSample
              ? '填写客户、样品和打样要求。'
              : '填客户、产品、材质和工艺；价格可不填。'}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">基本信息</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-6">
          <div>
            <Label>客户名称 *</Label>
            <Input className={BIG_INPUT} value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} placeholder="如：杭州知味观食品" />
          </div>
          <div>
            <Label>{isSample ? '要样日期 *' : '交期 *'}</Label>
            <Input type="date" className={BIG_INPUT} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{isSample ? '打什么样 *' : '产品明细 *'}</CardTitle>
          {!isSample && (
            <Button type="button" variant="outline" size="sm" onClick={() => setProducts([...products, emptyProduct()])}>
              <Plus className="h-4 w-4 mr-1" /> 加产品
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2 text-sm text-slate-400 px-0.5 whitespace-nowrap overflow-x-auto">
            <span className="w-36 shrink-0 sm:flex-1 sm:min-w-[7rem]">产品名称</span>
            <span className="w-28 shrink-0">盒型</span>
            <span className="w-36 shrink-0">尺寸mm</span>
            <span className="w-24 shrink-0">{isSample ? '打样数量' : '数量'}</span>
            <span className="w-16 shrink-0">单位</span>
            {!isSample && <span className="w-28 shrink-0">单价(选填)</span>}
            {!isSample && <span className="w-24 shrink-0 text-right">小计</span>}
            <span className="w-11 shrink-0"></span>
          </div>
          <p className="text-xs text-slate-400 -mt-1">盒型如天地盖/书型盒；尺寸如 120×80×40（长×宽×高 mm）。单价可不填。</p>
          {products.map((p, i) => {
            const sub = (Number(p.unitPrice) || 0) * (Number(p.quantity) || 0);
            return (
              <div key={i} className="flex gap-2 items-center overflow-x-auto">
                <Input className={`w-36 shrink-0 sm:flex-1 sm:min-w-[7rem] ${CELL_INPUT}`} placeholder={isSample ? '精华色盒样' : `产品${i + 1}`} value={p.name} onChange={(e) => setProduct(i, { name: e.target.value })} />
                <Input className={`w-28 shrink-0 ${CELL_INPUT}`} placeholder="天地盖" value={p.boxType} onChange={(e) => setProduct(i, { boxType: e.target.value })} />
                <Input className={`w-36 shrink-0 ${CELL_INPUT}`} placeholder="120×80×40" value={p.sizeMm} onChange={(e) => setProduct(i, { sizeMm: e.target.value })} />
                <Input type="number" className={`w-24 shrink-0 ${CELL_INPUT}`} placeholder={isSample ? '5' : '5000'} value={p.quantity} onChange={(e) => setProduct(i, { quantity: e.target.value })} />
                <Input className={`w-16 shrink-0 ${CELL_INPUT}`} value={p.unit} onChange={(e) => setProduct(i, { unit: e.target.value })} />
                {!isSample && (
                  <>
                    <Input type="number" step="0.01" className={`w-28 shrink-0 ${CELL_INPUT}`} placeholder="选填" value={p.unitPrice} onChange={(e) => setProduct(i, { unitPrice: e.target.value })} />
                    <span className="w-24 shrink-0 text-right text-base text-slate-600">{sub > 0 ? fmtMoney(sub) : '—'}</span>
                  </>
                )}
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" disabled={products.length === 1}
                  onClick={() => setProducts(products.filter((_, j) => j !== i))}>
                  <Trash2 className="h-4 w-4 text-slate-400" />
                </Button>
              </div>
            );
          })}
          {!isSample && (
            <div className="flex items-center justify-end gap-3 pt-3 border-t">
              <span className="text-sm text-slate-500">订单总价（选填）：</span>
              <Input type="number" className="w-44 h-11 text-base" value={form.saleAmount} onChange={(e) => setForm({ ...form, saleAmount: e.target.value })} placeholder="选填" />
            </div>
          )}
        </CardContent>
      </Card>

      {/* 要求：打样必填且醒目；大货也建议写 */}
      <Card className={isSample ? 'border-amber-300 border-2' : ''}>
        <CardHeader>
          <CardTitle className="text-base">
            {isSample ? '打样要求 *' : '订单要求'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            className="min-h-[140px] text-base px-4 py-3"
            value={form.requirements}
            onChange={(e) => setForm({ ...form, requirements: e.target.value })}
            placeholder={isSample
              ? '例：尺寸 120×80×40，灰板 2.0，四色+烫金 logo，做 5 套，寄宁波海曙；内托要 EVA 植绒。'
              : '尺寸、材质、工艺、易错点、客户要求等。'}
          />
          {isSample && !reqText && (
            <p className="text-sm text-amber-700 mt-2">请填写打样要求。</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">材质与工艺（选清楚）</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div>
            <div className="text-sm text-slate-500 mb-2">灰板厚度</div>
            <div className="flex flex-wrap gap-2 items-center">
              {GREYBOARD_OPTIONS.map((g) => (
                <button key={g} type="button" onClick={() => setGreyboard(greyboard === g ? '' : g)} className={chipCls(greyboard === g)}>
                  {g}
                </button>
              ))}
              {greyboard && (
                <Input className="w-80 h-10 text-sm" value={greyboardSpec} onChange={(e) => setGreyboardSpec(e.target.value)} placeholder="灰板规格/尺寸" />
              )}
            </div>
          </div>
          <div>
            <div className="text-sm text-slate-500 mb-2">内衬</div>
            <div className="flex flex-wrap gap-2 items-center">
              {LINER_OPTIONS.map((l) => (
                <button key={l} type="button" onClick={() => setLiner(liner === l ? '' : l)} className={chipCls(liner === l)}>
                  {l}
                </button>
              ))}
              {liner && (
                <>
                  <button type="button" onClick={() => setLinerFlock(!linerFlock)} className={chipCls(linerFlock, 'purple')}>植绒</button>
                  {LINER_PAPER_OPTIONS.map((lp) => (
                    <button key={lp} type="button" onClick={() => setLinerPaper(linerPaper === lp ? '' : lp)} className={chipCls(linerPaper === lp, 'purple')}>{lp}</button>
                  ))}
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm text-slate-500">成品包装：</div>
            <button type="button" onClick={() => setBagging(!bagging)} className={chipCls(bagging, 'emerald')}>成品套袋</button>
          </div>
          <div>
            <div className="text-sm text-slate-500 mb-2">印刷与表面工艺</div>
            <div className="flex flex-wrap gap-2">
              {CRAFT_OPTIONS.map((c) => (
                <button key={c} type="button" onClick={() => toggleCraft(c)} className={chipCls(crafts.includes(c))}>{c}</button>
              ))}
            </div>
            <Input className={BIG_INPUT} value={specsText} onChange={(e) => setSpecsText(e.target.value)} placeholder="面纸/尺寸等补充" />
          </div>
        </CardContent>
      </Card>

      {!isSample && (
        <>
          <Card>
            <CardHeader><CardTitle className="text-base">客户特殊要求（补充）</CardTitle></CardHeader>
            <CardContent>
              <Textarea
                className="min-h-[80px] text-base px-4 py-3"
                value={form.specialReq}
                onChange={(e) => setForm({ ...form, specialReq: e.target.value })}
                placeholder="与上面「订单要求」重复可不填"
              />
            </CardContent>
          </Card>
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
                    className={`shrink-0 rounded-full border px-4 py-2 text-sm whitespace-nowrap transition-colors ${
                      m.inStock ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 text-slate-500'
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
        </>
      )}

      <p className="text-sm text-slate-400">
        {isSample ? '提交后编号 ZY-…' : '提交后编号 ZJ-…，自动生成全流程节点。'}
      </p>
      <div className="flex justify-end gap-3">
        <Button variant="outline" size="lg" asChild><Link to="/orders">取消</Link></Button>
        <Button size="lg" className="px-10" disabled={!valid || submitting} onClick={() => void submit()}>
          {submitting ? '提交中…' : isSample ? '发起打样' : '创建订单'}
        </Button>
      </div>
    </div>
  );
}
