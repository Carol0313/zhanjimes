import { useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router';
import {
  ArrowLeft, CheckCircle2, Circle, Undo2, AlertTriangle, PackageCheck,
  SkipForward, MinusCircle, TrendingDown, Mic, Sparkles, Loader2, Printer, FileSpreadsheet,
  RefreshCw, Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { CompletePayload } from '@/store/AppContext';
import { api } from '@/api/client';
import {
  canOperateNode, canSeePurchasePrice, canSeeSaleAmount, currentNodeDef,
  fmtDate, fmtDateTime, fmtMoney, isOverdue, nodeDefsFor, NODE_VENDOR_TYPES,
  nodeOwnerLabel, nodeTitle, orderRequirements, PURCHASE_STATUS_NAME, sampleNeedsAssign,
} from '@/types';
import { exportOrderExcel, OrderPrintSheet, printOrder } from '@/components/OrderDocument';
import OrderCostSheet from '@/components/OrderCostSheet';
import OrderAttachments from '@/components/OrderAttachments';
import AssignSamplePanel from '@/components/AssignSamplePanel';
import OrderChangeDialog from '@/components/OrderChangeDialog';
import FactoryCostBlock from '@/components/FactoryCostBlock';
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, orders, completeNode, skipNode, returnNode, receiveItem, vendors, deleteOrder, deletePurchaseItem } = useStore();
  const [completeOpen, setCompleteOpen] = useState(false);
  const [changeOpen, setChangeOpen] = useState(false);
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
  const [greyboardQty, setGreyboardQty] = useState('');
  const [workMinutes, setWorkMinutes] = useState('');
  // 语音报数
  const [voiceText, setVoiceText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [listening, setListening] = useState(false);

  const order = orders.find((o) => o.id === id);
  if (!user || !order) {
    return <div className="text-slate-500">订单不存在。<Link to="/orders" className="text-blue-600 underline">返回列表</Link></div>;
  }

  const nodeDefs = nodeDefsFor(order.kind);
  const curDef = currentNodeDef(order);
  const curIdx = nodeDefs.findIndex((d) => d.key === curDef?.key);
  const isSample = order.kind === 'sample';
  const needsAssign = sampleNeedsAssign(order);
  const forceAssign = searchParams.get('assign') === '1';
  const operable = canOperateNode(user, order) && !order.completed && !needsAssign;
  const showSale = canSeeSaleAmount(user);
  const showPurchase = canSeePurchasePrice(user);
  const canReceive = ['warehouse', 'admin'].includes(user.role);
  const overdueDeadline = !order.completed && isOverdue(order.deadline, false);
  const returnableDefs = nodeDefs.slice(0, Math.max(curIdx, 0));
  const reqText = orderRequirements(order);
  const canChange = ['admin', 'director'].includes(user.role) && !order.completed;
  const changes = order.changes ?? [];
  const latestChange = changes[0];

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
    .map((n) => ({ name: nodeDefs.find((d) => d.key === n.key)?.name ?? n.key, qty: n.actualQty! }));

  const isCutNode = curDef?.key === 'diecut' || curDef?.key === 'sample_make';

  const openComplete = () => {
    setRemark(''); setActualQty(''); setDefectQty(''); setDefectAction('返工');
    setVendor(''); setVendorOther(''); setOutsourceFee(''); setExpectReturn(''); setVoiceText('');
    setGreyboardQty(''); setWorkMinutes('');
    setCompleteOpen(true);
  };

  const submitComplete = () => {
    if (isCutNode && (!Number(greyboardQty) || !Number(workMinutes))) return;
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
    if (isCutNode) {
      payload.greyboardQty = Number(greyboardQty);
      payload.greyboardUnit = '张';
      payload.workMinutes = Number(workMinutes);
    }
    completeNode(order.id, payload);
    setCompleteOpen(false);
  };

  const cutValid = !isCutNode || (Number(greyboardQty) > 0 && Number(workMinutes) > 0);

  return (
    <div className="space-y-5 max-w-5xl">
      <OrderPrintSheet order={order} showSale={showSale} />

      <div className="order-screen-content space-y-5">
      <div className="flex items-start sm:items-center gap-3 flex-wrap no-print">
        <Button asChild variant="ghost" size="icon" className="shrink-0"><Link to="/orders"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <div className="flex-1 min-w-[200px]">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2 flex-wrap">
            {order.code}
            {isSample
              ? <Badge className="bg-amber-500 hover:bg-amber-500">打样</Badge>
              : <Badge variant="secondary">大货</Badge>}
            {order.completed
              ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已完结</Badge>
              : <Badge className="bg-blue-600 hover:bg-blue-600">进行中 · {curDef?.name}</Badge>}
            {overdueDeadline && <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" /> 已超交期</Badge>}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {order.createdByName} 发起 · 要求看下面黄底框，按上面做就行
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {canChange && (
            <Button className="bg-orange-600 hover:bg-orange-700" onClick={() => setChangeOpen(true)}>
              <RefreshCw className="h-4 w-4 mr-1.5" /> 客户变更
            </Button>
          )}
          <Button variant="outline" onClick={() => exportOrderExcel(order, showSale)}>
            <FileSpreadsheet className="h-4 w-4 mr-1.5" /> 导出 Excel
          </Button>
          <Button variant="outline" onClick={printOrder}>
            <Printer className="h-4 w-4 mr-1.5" /> 打印
          </Button>
          {user.role === 'admin' && (
            <Button
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50"
              onClick={async () => {
                if (!confirm(`确定删除订单 ${order.code}？相关数据都会删掉，不可恢复。`)) return;
                try {
                  await deleteOrder(order.id);
                  toast.success('订单已删除');
                  navigate('/orders');
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : '删除失败');
                }
              }}
            >
              <Trash2 className="h-4 w-4 mr-1.5" /> 删除订单
            </Button>
          )}
          {operable && (
            <>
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
            </>
          )}
        </div>
      </div>

      {/* 最新客户变更：先看这个，再看要求 */}
      {latestChange && (
        <div className="rounded-2xl border-2 border-orange-400 bg-orange-50 p-5">
          <div className="flex items-center gap-2 flex-wrap text-sm font-semibold text-orange-900">
            <RefreshCw className="h-4 w-4" />
            最新变更
            <Badge className="bg-orange-600 hover:bg-orange-600 text-[11px]">
              {latestChange.action === 'rewind' ? '已退回重做' : '已通知'}
            </Badge>
            <span className="font-normal text-orange-800/80">
              {fmtDateTime(latestChange.createdAt)} · {latestChange.createdByName}
            </span>
          </div>
          <div className="text-lg text-slate-900 whitespace-pre-wrap leading-relaxed font-medium mt-2">
            {latestChange.summary}
          </div>
          {latestChange.action === 'rewind' && latestChange.rewindToKey && (
            <div className="text-sm text-orange-800 mt-2">
              已退回到：{nodeTitle(
                order.nodes.find((n) => n.key === latestChange.rewindToKey),
                nodeDefs.find((d) => d.key === latestChange.rewindToKey),
              )}
            </div>
          )}
        </div>
      )}

      {/* 要求置顶：全员照这个做，不用再问老板 */}
      {reqText ? (
        <div className={`rounded-2xl border-2 p-5 ${isSample ? 'border-amber-400 bg-amber-50' : 'border-amber-300 bg-amber-50/80'}`}>
          <div className="text-sm font-semibold text-amber-900 mb-2">
            {isSample ? '打样要求（照着做）' : '订单要求（照着做）'}
          </div>
          <div className="text-lg text-slate-900 whitespace-pre-wrap leading-relaxed font-medium">{reqText}</div>
          {order.specs && (
            <div className="mt-3 text-base text-slate-700">
              <span className="text-slate-500">材质工艺：</span>{order.specs}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-slate-500 text-sm">
          发起人还没写要求。有不清楚的请直接联系 {order.createdByName || '老板'}。
        </div>
      )}

      {changes.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">变更记录（{changes.length}）</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {changes.map((c) => (
              <div key={c.id} className="rounded-xl border bg-slate-50/80 px-4 py-3">
                <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500">
                  <span>{fmtDateTime(c.createdAt)}</span>
                  <span>· {c.createdByName}</span>
                  <Badge variant="outline" className="text-[10px]">
                    {c.action === 'rewind' ? '退回重做' : '只通知'}
                  </Badge>
                  {c.action === 'rewind' && c.rewindToKey && (
                    <span>
                      → {nodeTitle(
                        order.nodes.find((n) => n.key === c.rewindToKey),
                        nodeDefs.find((d) => d.key === c.rewindToKey),
                      )}
                    </span>
                  )}
                </div>
                <div className="text-sm text-slate-800 mt-1 whitespace-pre-wrap">{c.summary}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* 图片/视频附件：所有订单可传 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">图片 / 视频</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderAttachments order={order} user={user} />
        </CardContent>
      </Card>

      {/* 基本信息 */}
      <Card>
        <CardContent className="p-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><div className="text-xs text-slate-400">客户</div><div className="font-medium mt-0.5">{order.customer}</div></div>
          <div><div className="text-xs text-slate-400">产品</div><div className="font-medium mt-0.5">{order.product}</div></div>
          <div><div className="text-xs text-slate-400">数量</div><div className="font-medium mt-0.5">{order.quantity.toLocaleString()} {order.unit}</div></div>
          <div><div className="text-xs text-slate-400">{isSample ? '要样日期' : '交期'}</div><div className={`font-medium mt-0.5 ${overdueDeadline ? 'text-red-600' : ''}`}>{fmtDate(order.deadline)}</div></div>
          {showSale && order.saleAmount != null && order.saleAmount > 0 && (
            <div>
              <div className="text-xs text-slate-400">订单金额</div>
              <div className="font-medium mt-0.5">{fmtMoney(order.saleAmount)}</div>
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
                  <TableHead>产品名称</TableHead>
                  <TableHead>盒型</TableHead>
                  <TableHead>尺寸mm</TableHead>
                  <TableHead>数量</TableHead>
                  {showSale && <TableHead>单价</TableHead>}
                  {showSale && <TableHead>小计</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.boxType || '—'}</TableCell>
                    <TableCell>{p.sizeMm || '—'}</TableCell>
                    <TableCell>{p.quantity.toLocaleString()} {p.unit}</TableCell>
                    {showSale && <TableCell>{p.unitPrice != null && p.unitPrice > 0 ? `¥${p.unitPrice}/${p.unit}` : '—'}</TableCell>}
                    {showSale && <TableCell>{p.unitPrice != null && p.unitPrice > 0 ? fmtMoney(p.unitPrice * p.quantity) : '—'}</TableCell>}
                  </TableRow>
                ))}
                {showSale && order.saleAmount != null && (
                  <TableRow className="bg-slate-50">
                    <TableCell className="font-medium" colSpan={3}>合计</TableCell>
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

      {isSample && <AssignSamplePanel order={order} forceEdit={forceAssign || needsAssign} />}

      {/* 流程节点时间线 */}
      <Card>
        <CardHeader><CardTitle className="text-base">{isSample ? '打样进度' : '生产流程'} · 责任到人</CardTitle></CardHeader>
        <CardContent>
          <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5">
            {order.nodes.map((node, i) => {
              const def = nodeDefs[i] ?? nodeDefs.find((d) => d.key === node.key);
              const done = node.status === 'done';
              const skipped = node.status === 'skipped';
              const isCurrent = !order.completed && node.status === 'pending' && node.key === curDef?.key;
              const nodeOverdue = isCurrent && isOverdue(node.plannedDate, false);
              const owner = nodeOwnerLabel(node, def);
              const taskText = node.instruction || (!done && !skipped && !node.title ? def?.hint : undefined);
              return (
                <li key={node.key} className="ml-5 relative">
                  <span className={`absolute -left-[27px] top-0.5 rounded-full bg-white ${
                    done ? 'text-emerald-500' : skipped ? 'text-slate-300' : isCurrent ? 'text-blue-600' : 'text-slate-300'}`}>
                    {done ? <CheckCircle2 className="h-5 w-5" /> : skipped ? <MinusCircle className="h-5 w-5" /> : <Circle className={`h-5 w-5 ${isCurrent ? 'fill-blue-100' : ''}`} />}
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-medium ${done ? 'text-slate-700' : skipped ? 'text-slate-400 line-through' : isCurrent ? 'text-blue-700' : 'text-slate-400'}`}>
                      {i + 1}. {nodeTitle(node, def)}
                    </span>
                    <Badge variant="outline" className={`text-[11px] ${!node.assigneeId && !done ? 'border-amber-400 text-amber-700' : ''}`}>
                      {owner}
                    </Badge>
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
                  {(node.greyboardQty != null || node.workMinutes != null) && (
                    <div className="text-xs text-amber-800 mt-1">
                      开料：灰板 {node.greyboardQty ?? '—'}{node.greyboardUnit || '张'}
                      {node.workMinutes != null && <> · 用时 {node.workMinutes} 分钟</>}
                    </div>
                  )}
                  {taskText && !done && !skipped && (
                    <div className="text-xs text-slate-500 mt-0.5">{taskText}</div>
                  )}
                  {node.remark && <div className="text-xs text-slate-500 mt-0.5">备注：{node.remark}</div>}
                  {node.returned && node.returnReason && <div className="text-xs text-red-600 mt-0.5">退回原因：{node.returnReason}</div>}
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {/* 材料采购（打样单一般不走采购，有则显示） */}
      {!isSample || order.purchaseItems.length > 0 ? (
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
                      <div className="flex items-center gap-1">
                        {canReceive && pi.status !== 'received' && (
                          <Button size="sm" variant="outline" onClick={() => receiveItem(order.id, pi.id)}>
                            <PackageCheck className="h-3.5 w-3.5 mr-1" /> 确认收货
                          </Button>
                        )}
                        {pi.status === 'received' && <span className="text-xs text-slate-400">{pi.receivedBy} {fmtDate(pi.receivedAt)}</span>}
                        {user.role === 'admin' && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            title="删除采购项"
                            onClick={async () => {
                              if (!confirm(`确定删除「${pi.material}」？`)) return;
                              try {
                                await deletePurchaseItem(order.id, pi.id);
                                toast.success('已删除');
                              } catch (e) {
                                toast.error(e instanceof Error ? e.message : '删除失败');
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-red-400" />
                          </Button>
                        )}
                      </div>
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
      ) : null}

      {['admin', 'director', 'finance'].includes(user.role) && (
        <FactoryCostBlock order={order} user={user} />
      )}

      {/* 专属成本明细（材料/外协关联 + 分环节金额补录） */}
      {(showPurchase || showSale) && (
        <Card>
          <CardHeader><CardTitle className="text-base">本单专属成本</CardTitle></CardHeader>
          <CardContent>
            <OrderCostSheet order={order} user={user} embedded />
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
                    <Label>外协费用（元，可空）</Label>
                    <Input type="number" className="mt-1" value={outsourceFee} onChange={(e) => setOutsourceFee(e.target.value)} placeholder="通常对账时再填" />
                    <p className="text-[11px] text-amber-700/80 mt-1">平时一单不填价；合作厂对账单来了，在「成本→对账」按对方明细挂到订单。</p>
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
            {isCutNode && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 space-y-3">
                <div className="text-sm font-medium text-amber-900">开料（灰板：模切→开槽）</div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>灰板用量（张）*</Label>
                    <Input type="number" className="mt-1 bg-white" value={greyboardQty}
                      onChange={(e) => setGreyboardQty(e.target.value)} placeholder="必填" />
                  </div>
                  <div>
                    <Label>开料用时（分钟）*</Label>
                    <Input type="number" className="mt-1 bg-white" value={workMinutes}
                      onChange={(e) => setWorkMinutes(e.target.value)} placeholder="含模切/开槽" />
                  </div>
                </div>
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
            <div>
              <Label className="mb-2 block">附图 / 视频（可选）</Label>
              <OrderAttachments order={order} user={user} nodeKey={curDef?.key} compact />
            </div>
            <p className="text-xs text-slate-400">
              确认后下一环节的人会收到提醒
              {curIdx >= 0 && curIdx < nodeDefs.length - 1
                ? <>：<b>{nodeTitle(order.nodes[curIdx + 1], nodeDefs[curIdx + 1])}</b>（{nodeOwnerLabel(order.nodes[curIdx + 1], nodeDefs[curIdx + 1])}）</>
                : <>，本单<b>完结</b></>}。
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteOpen(false)}>取消</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={!vendorValid || !cutValid} onClick={submitComplete}>确认完成</Button>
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
                <SelectContent className="max-h-72">
                  {returnableDefs.map((d, i) => {
                    const node = order.nodes.find((n) => n.key === d.key);
                    return (
                      <SelectItem key={d.key} value={d.key}>
                        {i + 1}. {d.name} · {nodeOwnerLabel(node, d)}
                      </SelectItem>
                    );
                  })}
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

      <OrderChangeDialog order={order} open={changeOpen} onOpenChange={setChangeOpen} />
      </div>
    </div>
  );
}
