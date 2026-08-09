import { useState } from 'react';
import { useParams, Link } from 'react-router';
import {
  ArrowLeft, CheckCircle2, Circle, Undo2, AlertTriangle, PackageCheck, EyeOff,
  SkipForward, MinusCircle, TrendingDown, Mic, Sparkles, Loader2,
} from 'lucide-react';
import { useStore } from '@/store/AppContext';
import type { CompletePayload } from '@/store/AppContext';
import { api } from '@/api/client';
import {
  canOperateNode, canSeeProfit, canSeePurchasePrice, canSeeSaleAmount, currentNodeDef,
  fmtDate, fmtDateTime, fmtMoney, isOverdue, NODE_DEFS, NODE_VENDOR_TYPES, orderCosts, PURCHASE_STATUS_NAME,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user, orders, completeNode, skipNode, returnNode, receiveItem, vendors } = useStore();
  const [completeOpen, setCompleteOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnTarget, setReturnTarget] = useState('');
  const [returnReason, setReturnReason] = useState('');
  // 完成节点表单
  const [remark, setRemark] = useState('');
  const [actualQty, setActualQty] = useState('');
  const [defectQty, setDefectQty] = useState('');
  const [defectAction, setDefectAction] = useState<string>('返工');
  const [vendor, setVendor] = useState('');
  const [vendorOther, setVendorOther] = useState('');
  const [outsourceFee, setOutsourceFee] = useState('');
  const [expectReturn, setExpectReturn] = useState('');
  // 语音报数
  const [voiceText, setVoiceText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [listening, setListening] = useState(false);

  const order = orders.find((o) => o.id === id);
  if (!user || !order) {
    return <div className="text-slate-500">订单不存在。<Link to="/orders" className="text-blue-600 underline">返回列表</Link></div>;
  }

  const curDef = currentNodeDef(order);
  const curIdx = NODE_DEFS.findIndex((d) => d.key === curDef?.key);
  const operable = canOperateNode(user, order) && !order.completed;
  const showSale = canSeeSaleAmount(user);
  const showProfit = canSeeProfit(user);
  const showPurchase = canSeePurchasePrice(user);
  const canReceive = ['warehouse', 'admin'].includes(user.role);
  const overdueDeadline = !order.completed && isOverdue(order.deadline, false);
  const returnableDefs = NODE_DEFS.slice(0, Math.max(curIdx, 0));
  const costs = orderCosts(order);
  const profit = order.profit ?? ((order.saleAmount ?? 0) - costs.total);

  // 外协节点：按环节过滤可选协作厂（印刷→印刷厂，烫金/UV→烫金厂+UV厂）
  const vendorTypes = curDef ? (NODE_VENDOR_TYPES[curDef.key] ?? []) : [];
  const vendorOptions = vendors.filter((v) => vendorTypes.includes(v.type));
  const vendorValid = !curDef?.outsourcing
    || (vendor !== '' && (vendor !== '__other' ? true : vendorOther.trim().length > 0));

  // 🎤 语音报数：浏览器语音识别 → DeepSeek 结构化解析
  const startListening = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.lang = 'zh-CN';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => {
      setVoiceText((prev) => (prev ? prev + '，' : '') + e.results[0][0].transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const parseVoice = async () => {
    if (!voiceText.trim()) return;
    setParsing(true);
    try {
      const r = await api.parseReport(voiceText, curDef?.key);
      if (r.parsed.actualQty != null) setActualQty(String(r.parsed.actualQty));
      if (r.parsed.defectQty != null) setDefectQty(String(r.parsed.defectQty));
      if (r.parsed.defectAction) setDefectAction(r.parsed.defectAction);
      if (r.parsed.remark) setRemark((prev) => (prev ? prev + '；' : '') + r.parsed.remark!);
    } catch { /* 静默失败，手动填写即可 */ }
    finally { setParsing(false); }
  };

  // 数量链：下单数 → 各环节产出
  const qtyChain = order.nodes
    .filter((n) => n.actualQty !== undefined)
    .map((n) => ({ name: NODE_DEFS.find((d) => d.key === n.key)?.name ?? n.key, qty: n.actualQty! }));

  const openComplete = () => {
    setRemark(''); setActualQty(''); setDefectQty(''); setDefectAction('返工');
    setVendor(''); setVendorOther(''); setOutsourceFee(''); setExpectReturn(''); setVoiceText('');
    setCompleteOpen(true);
  };

  const submitComplete = () => {
    const payload: CompletePayload = { remark: remark || undefined };
    if (curDef?.needsOutput && actualQty) payload.actualQty = Number(actualQty);
    if (curDef?.key === 'qc' && defectQty) {
      payload.defectQty = Number(defectQty);
      payload.defectAction = defectAction as CompletePayload['defectAction'];
    }
    if (curDef?.outsourcing) {
      payload.vendor = vendor === '__other' ? vendorOther.trim() : vendor;
      if (outsourceFee) payload.outsourceFee = Number(outsourceFee);
      if (expectReturn) payload.expectReturn = expectReturn;
    }
    completeNode(order.id, payload);
    setCompleteOpen(false);
  };

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="flex items-start sm:items-center gap-3 flex-wrap">
        <Button asChild variant="ghost" size="icon" className="shrink-0"><Link to="/orders"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <div className="flex-1 min-w-[200px]">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2 flex-wrap">
            {order.code}
            {order.completed
              ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
              : <Badge className="bg-blue-600 hover:bg-blue-600">进行中 · {curDef?.name}</Badge>}
            {overdueDeadline && <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> 已超交期</Badge>}
          </h2>
        </div>
        {operable && (
          <div className="flex gap-2 flex-wrap">
            {returnableDefs.length > 0 && (
              <Button variant="outline" className="text-red-600 border-red-200 hover:bg-red-50" onClick={() => setReturnOpen(true)}>
                <Undo2 className="h-4 w-4 mr-1.5" /> 退回
              </Button>
            )}
            {curDef?.optional && (
              <Button variant="outline" onClick={() => skipNode(order.id)}>
                <SkipForward className="h-4 w-4 mr-1.5" /> 本单无需{curDef.name}，跳过
              </Button>
            )}
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={openComplete}>
              <CheckCircle2 className="h-4 w-4 mr-1.5" /> 完成「{curDef?.name}」
            </Button>
          </div>
        )}
      </div>

      {/* 基本信息 */}
      <Card>
        <CardContent className="p-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><div className="text-xs text-slate-400">客户</div><div className="font-medium mt-0.5">{order.customer}</div></div>
          <div><div className="text-xs text-slate-400">产品</div><div className="font-medium mt-0.5">{order.product}</div></div>
          <div><div className="text-xs text-slate-400">数量</div><div className="font-medium mt-0.5">{order.quantity.toLocaleString()} {order.unit}</div></div>
          <div><div className="text-xs text-slate-400">交期</div><div className={`font-medium mt-0.5 ${overdueDeadline ? 'text-red-600' : ''}`}>{fmtDate(order.deadline)}</div></div>
          <div className="col-span-2"><div className="text-xs text-slate-400">规格工艺</div><div className="font-medium mt-0.5">{order.specs}</div></div>
          <div><div className="text-xs text-slate-400">设计稿</div><div className="font-medium mt-0.5">{order.designStatus}</div></div>
          <div><div className="text-xs text-slate-400">录单</div><div className="font-medium mt-0.5">{order.createdByName}</div></div>
          {showSale && order.saleAmount != null && (
            <div>
              <div className="text-xs text-slate-400">订单金额</div>
              <div className="font-medium mt-0.5">
                {fmtMoney(order.saleAmount)}
                {order.unitPrice != null && order.unitPrice > 0 && (
                  <span className="text-xs text-slate-400 ml-1">（单价 ¥{order.unitPrice}/{order.unit}）</span>
                )}
              </div>
            </div>
          )}
          {order.specialReq && (
            <div className="col-span-2 md:col-span-4">
              <div className="text-xs text-slate-400">客户特殊要求</div>
              <div className="font-medium mt-0.5 text-amber-700 bg-amber-50 rounded px-2 py-1 inline-block">{order.specialReq}</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 产品明细（多产品订单） */}
      {order.products && order.products.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">产品明细（{order.products.length} 个产品）</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>产品名称</TableHead><TableHead>数量</TableHead>
                  {showSale && <TableHead>单价</TableHead>}{showSale && <TableHead>小计</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.quantity.toLocaleString()} {p.unit}</TableCell>
                    {showSale && <TableCell>{p.unitPrice != null ? `¥${p.unitPrice}/${p.unit}` : '—'}</TableCell>}
                    {showSale && <TableCell>{p.unitPrice != null ? fmtMoney(p.unitPrice * p.quantity) : '—'}</TableCell>}
                  </TableRow>
                ))}
                {showSale && order.saleAmount != null && (
                  <TableRow className="bg-slate-50">
                    <TableCell className="font-medium">合计</TableCell>
                    <TableCell>{order.products.reduce((s, p) => s + p.quantity, 0).toLocaleString()}</TableCell>
                    <TableCell></TableCell>
                    <TableCell className="font-bold">{fmtMoney(order.saleAmount)}</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* 数量链 */}
      {qtyChain.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">数量链 · 损耗追溯</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-2 flex-wrap text-sm">
            <div className="rounded-lg bg-slate-100 px-3 py-2 text-center">
              <div className="text-xs text-slate-400">下单</div>
              <div className="font-bold">{order.quantity.toLocaleString()}</div>
            </div>
            {qtyChain.map((q, i) => {
              const prev = i === 0 ? order.quantity : qtyChain[i - 1].qty;
              const loss = prev - q.qty;
              return (
                <div key={q.name} className="flex items-center gap-2">
                  <span className="text-slate-300">→</span>
                  <div className="rounded-lg bg-blue-50 px-3 py-2 text-center">
                    <div className="text-xs text-slate-400">{q.name}</div>
                    <div className="font-bold text-blue-700">{q.qty.toLocaleString()}</div>
                    {loss !== 0 && (
                      <div className="text-[11px] text-red-500 flex items-center gap-0.5 justify-center">
                        <TrendingDown className="h-3 w-3" />{loss > 0 ? `-${loss}` : `+${-loss}`}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 流程节点时间线 */}
      <Card>
        <CardHeader><CardTitle className="text-base">生产流程 · 责任到人</CardTitle></CardHeader>
        <CardContent>
          <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5">
            {order.nodes.map((node, i) => {
              const def = NODE_DEFS[i];
              const done = node.status === 'done';
              const skipped = node.status === 'skipped';
              const isCurrent = !order.completed && node.status === 'pending' && node.key === curDef?.key;
              const nodeOverdue = isCurrent && isOverdue(node.plannedDate, false);
              return (
                <li key={node.key} className="ml-5 relative">
                  <span className={`absolute -left-[27px] top-0.5 rounded-full bg-white ${
                    done ? 'text-emerald-500' : skipped ? 'text-slate-300' : isCurrent ? 'text-blue-600' : 'text-slate-300'}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : skipped ? <MinusCircle className="h-5 w-5" /> : <Circle className={`h-5 w-5 ${isCurrent ? 'fill-blue-100' : ''}`} />}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-medium ${done ? 'text-slate-700' : skipped ? 'text-slate-400 line-through' : isCurrent ? 'text-blue-700' : 'text-slate-400'}`}>
                      {i + 1}. {def.name}
                    </span>
                    <Badge variant="outline" className="text-[11px]">{def.ownerLabel}</Badge>
                    {def.outsourcing && <Badge variant="secondary" className="text-[11px] bg-amber-100 text-amber-700 hover:bg-amber-100">外协</Badge>}
                    {isCurrent && <Badge className="bg-blue-600 hover:bg-blue-600 text-[11px]">当前环节</Badge>}
                    {skipped && <Badge variant="secondary" className="text-[11px]">本单跳过</Badge>}
                    {node.returned && <Badge variant="destructive" className="text-[11px]">曾被退回</Badge>}
                    {nodeOverdue && <Badge variant="destructive" className="text-[11px]">逾期</Badge>}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    计划 {fmtDate(node.plannedDate)}
                    {(done || skipped) && node.completedAt && <> · {skipped ? '跳过于' : '完成于'} {fmtDateTime(node.completedAt)} · {node.completedBy}</>}
                  </div>
                  {/* 外协信息 */}
                  {node.vendor && (
                    <div className="text-xs text-slate-600 mt-1 bg-amber-50 rounded px-2 py-1 inline-block">
                      协作厂：{node.vendor}
                      {showPurchase && node.outsourceFee !== undefined && <> · 协议价费用 {fmtMoney(node.outsourceFee)}</>}
                      {node.expectReturn && <> · 预计回厂 {fmtDate(node.expectReturn)}</>}
                    </div>
                  )}
                  {/* 报数信息 */}
                  {node.actualQty !== undefined && (
                    <div className="text-xs text-slate-600 mt-1">
                      实际产出：<b className="text-blue-700">{node.actualQty.toLocaleString()}</b> {order.unit}
                      {node.defectQty !== undefined && node.defectQty > 0 && (
                        <span className="text-red-600 ml-2">不合格 {node.defectQty}（{node.defectAction}）</span>
                      )}
                    </div>
                  )}
                  {node.remark && <div className="text-xs text-slate-500 mt-0.5">备注：{node.remark}</div>}
                  {node.returned && node.returnReason && <div className="text-xs text-red-600 mt-0.5">退回原因：{node.returnReason}</div>}
                  {!done && !skipped && !isCurrent && <div className="text-xs text-slate-400 mt-0.5">{def.hint}</div>}
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {/* 材料采购 */}
      <Card>
        <CardHeader><CardTitle className="text-base">纸张/材料采购</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>材料</TableHead><TableHead>规格</TableHead><TableHead>数量</TableHead>
                <TableHead>供应商</TableHead><TableHead>单价</TableHead><TableHead>约定到货</TableHead>
                <TableHead>状态</TableHead><TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.purchaseItems.map((pi) => {
                const late = pi.status !== 'received' && isOverdue(pi.expectedDate, false);
                return (
                  <TableRow key={pi.id}>
                    <TableCell className="font-medium">
                      {pi.material}
                      {pi.inStock && <Badge className="ml-1.5 bg-emerald-600 hover:bg-emerald-600 text-[11px]">现货</Badge>}
                    </TableCell>
                    <TableCell className="text-slate-500">{pi.spec || '—'}</TableCell>
                    <TableCell>{pi.quantity.toLocaleString()} {pi.unit}</TableCell>
                    <TableCell>{showPurchase ? (pi.supplier || '待指定') : <span className="text-slate-400">***</span>}</TableCell>
                    <TableCell>{showPurchase ? (pi.price ? fmtMoney(pi.price) : '—') : <span className="text-slate-400">***</span>}</TableCell>
                    <TableCell className={late ? 'text-red-600 font-medium' : ''}>{fmtDate(pi.expectedDate)}{late && ' 逾期'}</TableCell>
                    <TableCell>
                      <Badge variant={pi.status === 'received' ? 'default' : 'secondary'}
                        className={pi.status === 'received' ? 'bg-emerald-600 hover:bg-emerald-600' : ''}>
                        {PURCHASE_STATUS_NAME[pi.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {canReceive && pi.status !== 'received' && (
                        <Button size="sm" variant="outline" onClick={() => receiveItem(order.id, pi.id)}>
                          <PackageCheck className="h-3.5 w-3.5 mr-1" /> 确认收货
                        </Button>
                      )}
                      {pi.status === 'received' && <span className="text-xs text-slate-400">{pi.receivedBy} {fmtDate(pi.receivedAt)}</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
              {order.purchaseItems.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-slate-400 py-6">暂无材料需求</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 专属成本卡（老板/财务可见，毛利仅老板） */}
      {(showPurchase || showSale) && (
        <Card>
          <CardHeader><CardTitle className="text-base">本单专属成本</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
              <div className="rounded-lg bg-slate-50 p-3"><div className="text-xs text-slate-400">纸张材料</div><div className="font-bold mt-1">{fmtMoney(costs.paper)}</div></div>
              <div className="rounded-lg bg-slate-50 p-3"><div className="text-xs text-slate-400">外协费（协议价）</div><div className="font-bold mt-1">{fmtMoney(costs.outsource)}</div></div>
              <div className="rounded-lg bg-slate-50 p-3"><div className="text-xs text-slate-400">刀模费</div><div className="font-bold mt-1">{fmtMoney(costs.knifeMold)}</div></div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-400">运费（{order.freightPayer === 'zhanji' ? '展吉付' : '客户付'}）</div>
                <div className="font-bold mt-1">{fmtMoney(costs.freight)}</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-xs text-slate-400">计件工资（{order.pieceRate}元/{order.unit}）</div>
                <div className="font-bold mt-1">{fmtMoney(costs.pieceWage)}</div>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-6 text-sm border-t pt-3 flex-wrap">
              <span>专属成本合计：<b>{fmtMoney(costs.total)}</b></span>
              {showSale && <span>订单金额：<b>{fmtMoney(order.saleAmount ?? 0)}</b></span>}
              {showProfit && (
                <span className={profit >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                  毛利（未含公共分摊）：<b>{fmtMoney(profit)}</b>
                  {(order.saleAmount ?? 0) > 0 && <>（{((profit / (order.saleAmount ?? 1)) * 100).toFixed(1)}%）</>}
                </span>
              )}
              {!showProfit && <span className="text-slate-400 text-xs flex items-center gap-1"><EyeOff className="h-3.5 w-3.5" /> 毛利仅老板可见</span>}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 完成节点对话框 */}
      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>完成「{curDef?.name}」</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {curDef?.outsourcing && (
              <div className="space-y-3 rounded-lg bg-amber-50 p-3">
                <div className="text-xs font-medium text-amber-700">外协信息</div>
                <div>
                  <Label>协作厂（必选，从供应商列表选择）</Label>
                  <Select value={vendor} onValueChange={setVendor}>
                    <SelectTrigger className="mt-1 bg-white"><SelectValue placeholder="选择外发到哪里…" /></SelectTrigger>
                    <SelectContent>
                      {vendorOptions.map((v) => (
                        <SelectItem key={v.id} value={v.name}>{v.name}</SelectItem>
                      ))}
                      <SelectItem value="__other">其他（手动输入）</SelectItem>
                    </SelectContent>
                  </Select>
                  {vendorOptions.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">供应商列表暂无该类协作厂，请到「供应商管理」添加，或选“其他”手动输入。</p>
                  )}
                  {vendor === '__other' && (
                    <Input className="mt-2 bg-white" value={vendorOther} onChange={(e) => setVendorOther(e.target.value)} placeholder="手动输入协作厂名称" />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>外协费用（协议价，元）</Label>
                    <Input type="number" className="mt-1" value={outsourceFee} onChange={(e) => setOutsourceFee(e.target.value)} />
                  </div>
                  <div>
                    <Label>预计回厂日期</Label>
                    <Input type="date" className="mt-1" value={expectReturn} onChange={(e) => setExpectReturn(e.target.value)} />
                  </div>
                </div>
              </div>
            )}
            {curDef?.needsOutput && (
              <div className="space-y-3 rounded-lg bg-purple-50 p-3">
                <div className="text-xs font-medium text-purple-700 flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5" /> 语音报数（说一句，AI 帮你填）
                </div>
                <div className="flex gap-2">
                  <Input
                    value={voiceText}
                    onChange={(e) => setVoiceText(e.target.value)}
                    placeholder='如："模切完了，出了4950个，废了50张"'
                    className="bg-white"
                  />
                  <Button type="button" variant="outline" size="icon" onClick={startListening}
                    className={listening ? 'text-red-600 border-red-300 bg-red-50 shrink-0' : 'shrink-0'}
                    title="按住说话（需 Chrome）">
                    <Mic className={`h-4 w-4 ${listening ? 'animate-pulse' : ''}`} />
                  </Button>
                  <Button type="button" variant="outline" onClick={parseVoice} disabled={parsing || !voiceText.trim()} className="shrink-0">
                    {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'AI 解析'}
                  </Button>
                </div>
              </div>
            )}
            {curDef?.needsOutput && (
              <div>
                <Label>实际产出数量（{order.unit}）</Label>
                <Input type="number" className="mt-1" value={actualQty} onChange={(e) => setActualQty(e.target.value)} placeholder={`下单数 ${order.quantity}`} />
              </div>
            )}
            {curDef?.key === 'qc' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>不合格数量</Label>
                  <Input type="number" className="mt-1" value={defectQty} onChange={(e) => setDefectQty(e.target.value)} placeholder="0" />
                </div>
                <div>
                  <Label>处理方式</Label>
                  <Select value={defectAction} onValueChange={setDefectAction}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="返工">返工</SelectItem>
                      <SelectItem value="报废">报废</SelectItem>
                      <SelectItem value="补做">补做</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div>
              <Label>完成备注（可选）</Label>
              <Textarea value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="特殊情况说明…" className="mt-1" />
            </div>
            <p className="text-xs text-slate-400">
              确认后流转给下一环节
              {curIdx >= 0 && curIdx < NODE_DEFS.length - 1
                ? <>：<b>{NODE_DEFS[curIdx + 1].name}</b>（{NODE_DEFS[curIdx + 1].ownerLabel}）</>
                : <>，订单<b>完结</b></>}。
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={!vendorValid} onClick={submitComplete}>确认完成</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 退回对话框 */}
      <Dialog open={returnOpen} onOpenChange={setReturnOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>退回上一环节</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>退回到</Label>
              <Select value={returnTarget} onValueChange={setReturnTarget}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="选择要退回的环节" /></SelectTrigger>
                <SelectContent>
                  {returnableDefs.map((d) => (
                    <SelectItem key={d.key} value={d.key}>{d.name}（{d.ownerLabel}）</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>退回原因（必填，全程留痕）</Label>
              <Textarea value={returnReason} onChange={(e) => setReturnReason(e.target.value)} placeholder="如：模切毛边超标，需重新调整刀模…" className="mt-1" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnOpen(false)}>取消</Button>
            <Button variant="destructive" disabled={!returnTarget || !returnReason.trim()}
              onClick={() => { returnNode(order.id, returnTarget, returnReason); setReturnOpen(false); setReturnTarget(''); setReturnReason(''); }}>
              确认退回
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
