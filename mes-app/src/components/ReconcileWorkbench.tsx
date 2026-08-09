import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle, Camera, Check, FileSpreadsheet, Loader2, Plus, RefreshCw, Trash2, Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { useStore } from '@/store/AppContext';
import type { VendorBill, VendorBillLine, VendorBillReminder, VendorLedgerRow } from '@/types';
import { fmtMoney, VENDOR_TYPE_NAME } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

const STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  matching: '对账中',
  confirmed: '已确认',
};

function matchBadge(status: string) {
  if (status === 'accepted_theirs' || status === 'bound') {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">已挂订单</Badge>;
  }
  if (status === 'accepted_ours') {
    return <Badge className="bg-emerald-600 hover:bg-emerald-600">已对（认我方）</Badge>;
  }
  if (status === 'matched') return <Badge className="bg-emerald-600 hover:bg-emerald-600">绿 · 可确认</Badge>;
  if (status === 'suspected') return <Badge className="bg-amber-500 hover:bg-amber-500">黄 · 疑似</Badge>;
  if (status === 'ignored') return <Badge variant="secondary">下期</Badge>;
  return <Badge variant="destructive">待挂订单</Badge>;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('读文件失败'));
    r.readAsDataURL(file);
  });
}

function sheetToLines(file: ArrayBuffer) {
  const wb = XLSX.read(file, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return rows.map((row, i) => {
    const keys = Object.keys(row);
    const find = (...names: string[]) => {
      const k = keys.find((x) => names.some((n) => x.toLowerCase().includes(n) || x.includes(n)));
      return k ? row[k] : '';
    };
    const amountRaw = find('金额', 'amount', '合计', '小计') || row[keys[keys.length - 1]];
    const amount = Number(String(amountRaw).replace(/[,¥￥元\s]/g, '')) || 0;
    return {
      lineDate: String(find('日期', 'date') || '').slice(0, 10),
      summary: String(find('品名', '摘要', '内容', '项目', '物料') || Object.values(row)[0] || `第${i + 1}行`),
      quantity: Number(find('数量', 'qty')) || null,
      unitPrice: Number(find('单价', 'price')) || null,
      amount,
      partnerRef: String(find('单号', '单据', '发票') || ''),
      orderCodeHint: String(find('订单', 'order', '展吉') || ''),
      sortOrder: i,
    };
  }).filter((l) => l.amount !== 0);
}

export default function ReconcileWorkbench() {
  const { user, vendors, refresh } = useStore();
  const canEdit = !!user && ['admin', 'finance'].includes(user.role);

  const [bills, setBills] = useState<VendorBill[]>([]);
  const [reminders, setReminders] = useState<VendorBillReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [bill, setBill] = useState<VendorBill | null>(null);
  const [ledger, setLedger] = useState<VendorLedgerRow[]>([]);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [vendorId, setVendorId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [statementTotal, setStatementTotal] = useState('');

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [bindLine, setBindLine] = useState<VendorBillLine | null>(null);
  const [orderQ, setOrderQ] = useState('');
  const [settleOrders, setSettleOrders] = useState<Awaited<ReturnType<typeof api.settleOrders>>['orders']>([]);
  const [settleLoading, setSettleLoading] = useState(false);
  const [allowDiff, setAllowDiff] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const [b, r] = await Promise.all([
        api.vendorBills(),
        api.vendorBillReminders().catch(() => ({ reminders: [] as VendorBillReminder[] })),
      ]);
      setBills(b.bills);
      setReminders(r.reminders);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBill = useCallback(async (id: string) => {
    setBusy(true);
    try {
      const r = await api.vendorBill(id);
      setBill(r.bill);
      setLedger(r.ledger);
      setActiveId(id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '加载账单失败');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void loadList(); }, [loadList]);

  const settledTotal = useMemo(
    () => (bill?.lines ?? [])
      .filter((l) => l.matchStatus === 'accepted_theirs' || l.matchStatus === 'accepted_ours')
      .reduce((s, l) => s + (Number(l.amount) || 0), 0),
    [bill],
  );
  const pendingLines = useMemo(
    () => (bill?.lines ?? []).filter((l) => ['unmatched', 'suspected'].includes(l.matchStatus)).length,
    [bill],
  );
  const diff = bill ? bill.statementTotal - settledTotal : 0;

  const openSettle = async (line: VendorBillLine) => {
    setBindLine(line);
    setOrderQ(line.orderCodeHint || line.orderCode || '');
    if (!activeId) return;
    setSettleLoading(true);
    try {
      const r = await api.settleOrders(activeId, line.orderCodeHint || line.orderCode || '');
      setSettleOrders(r.orders);
    } catch {
      setSettleOrders([]);
    } finally {
      setSettleLoading(false);
    }
  };

  const searchSettle = async (q: string) => {
    setOrderQ(q);
    if (!activeId) return;
    setSettleLoading(true);
    try {
      const r = await api.settleOrders(activeId, q);
      setSettleOrders(r.orders);
    } catch {
      setSettleOrders([]);
    } finally {
      setSettleLoading(false);
    }
  };

  const createBill = async () => {
    const v = vendors.find((x) => x.id === vendorId);
    if (!v || !periodStart || !periodEnd) {
      toast.error('请选择合作方和账期');
      return;
    }
    setBusy(true);
    try {
      const r = await api.createVendorBill({
        vendorId: v.id,
        vendorName: v.name,
        periodStart,
        periodEnd,
        statementTotal: statementTotal ? Number(statementTotal) : 0,
        source: 'manual',
      });
      setCreateOpen(false);
      setStatementTotal('');
      await loadList();
      setBill(r.bill);
      setLedger(r.ledger);
      setActiveId(r.bill.id);
      toast.success(`已建对账任务，系统侧合计 ${fmtMoney(r.bill.systemTotal)}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '创建失败');
    } finally {
      setBusy(false);
    }
  };

  const runMatch = async () => {
    if (!activeId) return;
    setBusy(true);
    try {
      const r = await api.matchVendorBill(activeId);
      setBill(r.bill);
      setLedger(r.ledger);
      toast.success(`匹配完成：绿 ${r.stats.matched} / 黄 ${r.stats.suspected} / 红 ${r.stats.unmatched}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '匹配失败');
    } finally {
      setBusy(false);
    }
  };

  const importPaste = async () => {
    if (!activeId || !pasteText.trim()) return;
    setBusy(true);
    try {
      const r = await api.importVendorBillLines(activeId, { text: pasteText, source: 'paste' });
      setBill(r.bill);
      setPasteOpen(false);
      setPasteText('');
      toast.success(`已导入 ${r.imported} 行，正在自动匹配…`);
      const m = await api.matchVendorBill(activeId);
      setBill(m.bill);
      setLedger(m.ledger);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '导入失败');
    } finally {
      setBusy(false);
    }
  };

  const onExcel = async (file: File) => {
    if (!activeId) return;
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const lines = sheetToLines(buf);
      if (!lines.length) throw new Error('Excel 里没读到金额行');
      const r = await api.importVendorBillLines(activeId, { lines, source: 'excel' });
      setBill(r.bill);
      toast.success(`Excel 导入 ${r.imported} 行`);
      const m = await api.matchVendorBill(activeId);
      setBill(m.bill);
      setLedger(m.ledger);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Excel 导入失败');
    } finally {
      setBusy(false);
    }
  };

  const onOcr = async (file: File) => {
    if (!activeId) return;
    setBusy(true);
    try {
      const dataUrl = await fileToDataUrl(file);
      const { parsed } = await api.ocrStatement(dataUrl);
      if (parsed.rawHint) toast.message(parsed.rawHint);
      if (!parsed.lines.length) throw new Error('没识别到明细行，可改用粘贴或 Excel');
      const r = await api.importVendorBillLines(activeId, {
        lines: parsed.lines,
        source: 'ocr',
        statementTotal: parsed.statementTotal ?? undefined,
      });
      setBill(r.bill);
      if (parsed.statementTotal != null) {
        await api.patchVendorBill(activeId, { statementTotal: parsed.statementTotal });
      }
      const m = await api.matchVendorBill(activeId);
      setBill(m.bill);
      setLedger(m.ledger);
      toast.success(`OCR 导入 ${r.imported} 行并已匹配`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'OCR 失败');
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (
    line: VendorBillLine,
    action: 'accept_theirs' | 'accept_ours' | 'ignore' | 'confirm_match' | 'bind' | 'settle_to_order',
    extra?: { matchedKind?: string; matchedId?: string; orderId?: string | null; orderCode?: string; note?: string },
  ) => {
    if (!activeId) return;
    setBusy(true);
    try {
      const r = await api.resolveVendorBillLine(activeId, line.id, { action, ...extra });
      setBill(r.bill);
      if (r.ledger) setLedger(r.ledger);
      else {
        const detail = await api.vendorBill(activeId);
        setLedger(detail.ledger);
      }
      if (['accept_theirs', 'settle_to_order', 'bind', 'confirm_match'].includes(action)) {
        await refresh();
        toast.success('已挂到订单并写入成本');
      } else {
        toast.success('已处理');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '操作失败');
    } finally {
      setBusy(false);
      setBindLine(null);
    }
  };

  const confirm = async () => {
    if (!activeId) return;
    setBusy(true);
    try {
      await api.acceptMatchedVendorBill(activeId);
      const r = await api.confirmVendorBill(activeId, { allowDiff, note: confirmNote });
      setBill(r.bill);
      await loadList();
      await refresh();
      toast.success('本期对账已确认');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '结案失败');
    } finally {
      setBusy(false);
    }
  };

  const saveTotalOnly = async () => {
    if (!activeId || !bill) return;
    const n = Number(statementTotal);
    if (!Number.isFinite(n)) {
      toast.error('请输入对方总额');
      return;
    }
    setBusy(true);
    try {
      const r = await api.patchVendorBill(activeId, { statementTotal: n });
      setBill(r.bill);
      // 刷新 systemTotal
      const d = await api.vendorBill(activeId);
      setBill(d.bill);
      setLedger(d.ledger);
      toast.success(
        Math.abs(d.bill.statementTotal - d.bill.systemTotal) < 0.01
          ? '总额一致 ✓'
          : `有差异 ${fmtMoney(d.bill.statementTotal - d.bill.systemTotal)}，建议导入明细`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-4">
      {reminders.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-amber-900">账期提醒</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm text-amber-900">
            {reminders.map((r) => (
              <div key={`${r.vendorId}-${r.kind}`} className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{r.message}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          合作厂不会一单一单报价：平时只记外发到哪；对账单来了（常跨几个月）→ 导入对方明细 → 老板/财务逐行挂到订单 → 成本才结算进该单。
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadList()} disabled={loading}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> 刷新
          </Button>
          {canEdit && (
            <Button size="sm" onClick={() => {
              setVendorId(vendors[0]?.id || '');
              const now = new Date();
              const end = now.toISOString().slice(0, 10);
              const start = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().slice(0, 10);
              setPeriodStart(start);
              setPeriodEnd(end);
              setCreateOpen(true);
            }}>
              <Plus className="h-4 w-4 mr-1" /> 收一张账单
            </Button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[280px_1fr] gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">对账任务</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 text-center text-slate-400 text-sm"><Loader2 className="h-4 w-4 animate-spin inline mr-1" />加载中</div>
            ) : bills.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-sm">还没有对账任务</div>
            ) : (
              <ul className="divide-y max-h-[480px] overflow-y-auto">
                {bills.map((b) => (
                  <li key={b.id} className={`flex items-stretch ${activeId === b.id ? 'bg-blue-50' : ''}`}>
                    <button
                      type="button"
                      className="flex-1 text-left px-3 py-2.5 text-sm hover:bg-slate-50/80 min-w-0"
                      onClick={() => void loadBill(b.id)}
                    >
                      <div className="font-medium text-slate-800 truncate">{b.vendorName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{b.periodStart} ~ {b.periodEnd}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-[10px]">{STATUS_LABEL[b.status] || b.status}</Badge>
                        <span className="text-xs text-slate-400">{fmtMoney(b.statementTotal)}</span>
                      </div>
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        className="px-2 text-red-400 hover:text-red-600 hover:bg-red-50"
                        title="删除对账任务"
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (!confirm(`确定删除「${b.vendorName}」${b.periodStart}~${b.periodEnd} 对账任务？`)) return;
                          try {
                            await api.deleteVendorBill(b.id);
                            if (activeId === b.id) {
                              setBill(null);
                              setActiveId(null);
                            }
                            await loadList();
                            toast.success('已删除');
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : '删除失败');
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4 min-w-0">
          {!bill ? (
            <Card>
              <CardContent className="py-16 text-center text-slate-400 text-sm">
                左侧选一个任务，或点「收一张账单」开始（支持跨 3 个月一次对完）
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-800 text-lg">{bill.vendorName}</div>
                      <div className="text-sm text-slate-500 mt-0.5">
                        账期 {bill.periodStart} ~ {bill.periodEnd}
                        {' · '}
                        {STATUS_LABEL[bill.status] || bill.status}
                        {bill.confirmedBy && ` · ${bill.confirmedBy} 确认`}
                      </div>
                    </div>
                    {canEdit && bill.status !== 'confirmed' && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => setPasteOpen(true)}>
                          <Upload className="h-3.5 w-3.5 mr-1" /> 粘贴明细
                        </Button>
                        <label className="inline-flex">
                          <Button size="sm" variant="outline" disabled={busy} asChild>
                            <span><FileSpreadsheet className="h-3.5 w-3.5 mr-1" /> Excel</span>
                          </Button>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void onExcel(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <label className="inline-flex">
                          <Button size="sm" variant="outline" disabled={busy} asChild>
                            <span><Camera className="h-3.5 w-3.5 mr-1" /> 拍照/截图</span>
                          </Button>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void onOcr(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <Button size="sm" disabled={busy || !(bill.lines?.length)} onClick={() => void runMatch()}>
                          重新匹配
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div className="rounded-md bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">对方账单合计</div>
                      <div className="font-semibold text-lg mt-0.5">{fmtMoney(bill.statementTotal)}</div>
                    </div>
                    <div className="rounded-md bg-blue-50 p-3">
                      <div className="text-xs text-slate-500">已挂到订单</div>
                      <div className="font-semibold text-lg mt-0.5 text-blue-800">{fmtMoney(settledTotal)}</div>
                    </div>
                    <div className={`rounded-md p-3 ${pendingLines === 0 && Math.abs(diff) < 0.01 ? 'bg-emerald-50' : 'bg-amber-50'}`}>
                      <div className="text-xs text-slate-500">未挂差额 / 待处理行</div>
                      <div className="font-semibold text-lg mt-0.5">
                        {fmtMoney(diff)}
                        <span className="text-sm font-normal text-slate-500 ml-1">· {pendingLines} 行</span>
                      </div>
                    </div>
                    <div className="rounded-md bg-slate-50 p-3">
                      <div className="text-xs text-slate-500">可挂订单线索</div>
                      <div className="font-semibold text-lg mt-0.5">{ledger.length}</div>
                    </div>
                  </div>

                  {canEdit && bill.status !== 'confirmed' && (
                    <div className="flex flex-wrap items-end gap-2 border-t pt-3">
                      <div className="flex-1 min-w-[140px]">
                        <Label className="text-xs">懒人对总额（可不导明细）</Label>
                        <Input
                          type="number"
                          className="mt-1"
                          placeholder={String(bill.statementTotal || '')}
                          value={statementTotal}
                          onChange={(e) => setStatementTotal(e.target.value)}
                        />
                      </div>
                      <Button variant="secondary" size="sm" disabled={busy} onClick={() => void saveTotalOnly()}>
                        只对总额
                      </Button>
                      {canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-500"
                          disabled={busy}
                          onClick={async () => {
                            if (!confirm('删除此对账任务？')) return;
                            await api.deleteVendorBill(bill.id);
                            setBill(null);
                            setActiveId(null);
                            await loadList();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" /> 删除
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 对方明细（主工作区） */}
              <Card>
                <CardHeader className="pb-2 flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-sm">对方账单明细（以对方说法为准）</CardTitle>
                    <p className="text-xs text-slate-400 mt-1">每一行点「挂订单」：选我们的订单 → 按对方金额写入该单成本</p>
                  </div>
                  <span className="text-xs text-slate-400">{bill.lines?.length ?? 0} 行</span>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>状态</TableHead>
                        <TableHead>日期</TableHead>
                        <TableHead>摘要</TableHead>
                        <TableHead className="text-right">金额</TableHead>
                        <TableHead>已挂订单</TableHead>
                        {canEdit && bill.status !== 'confirmed' && <TableHead className="w-[240px]">操作</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(bill.lines ?? []).map((line) => (
                        <TableRow
                          key={line.id}
                          className={
                            line.matchStatus === 'unmatched' ? 'bg-red-50/80'
                              : line.matchStatus === 'suspected' ? 'bg-amber-50/80'
                              : line.matchStatus === 'accepted_theirs' ? 'bg-emerald-50/40'
                              : ''
                          }
                        >
                          <TableCell>{matchBadge(line.matchStatus)}</TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{line.lineDate || '—'}</TableCell>
                          <TableCell className="text-xs max-w-[180px]">
                            <div className="truncate font-medium">{line.summary}</div>
                            {line.partnerRef && <div className="text-slate-400">对方单号 {line.partnerRef}</div>}
                          </TableCell>
                          <TableCell className="text-right text-sm font-medium">{fmtMoney(line.amount)}</TableCell>
                          <TableCell className="text-xs">
                            {line.orderCode
                              ? <span className="font-medium text-blue-700">{line.orderCode}</span>
                              : <span className="text-slate-400">未挂</span>}
                            {line.resolveNote && <div className="text-slate-400 mt-0.5">{line.resolveNote}</div>}
                          </TableCell>
                          {canEdit && bill.status !== 'confirmed' && (
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {line.matchStatus === 'suspected' && line.matchedId && (
                                  <Button size="sm" className="h-7 text-xs" disabled={busy}
                                    onClick={() => void resolve(line, 'confirm_match')}>确认并写入</Button>
                                )}
                                {!['accepted_theirs', 'accepted_ours', 'ignored'].includes(line.matchStatus) && (
                                  <Button size="sm" variant={line.matchStatus === 'suspected' ? 'outline' : 'default'} className="h-7 text-xs" disabled={busy}
                                    onClick={() => void openSettle(line)}>挂订单</Button>
                                )}
                                <Button size="sm" variant="ghost" className="h-7 text-xs text-slate-500" disabled={busy}
                                  onClick={() => void resolve(line, 'ignore')}>下期</Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-red-500"
                                  disabled={busy}
                                  onClick={async () => {
                                    if (!activeId || !confirm('删除这一行明细？')) return;
                                    setBusy(true);
                                    try {
                                      const r = await api.deleteVendorBillLine(activeId, line.id);
                                      setBill(r.bill);
                                      toast.success('已删行');
                                    } catch (e) {
                                      toast.error(e instanceof Error ? e.message : '删除失败');
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                      {(bill.lines?.length ?? 0) === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-slate-400 py-8 text-sm">
                            先导入对方明细（粘贴 / Excel / 拍照），再逐行挂到订单
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* 可挂线索（次要） */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">本账期关联订单线索（费用可尚未填）</CardTitle>
                </CardHeader>
                <CardContent className="p-0 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>日期</TableHead>
                        <TableHead>类型</TableHead>
                        <TableHead>订单</TableHead>
                        <TableHead>客户/产品</TableHead>
                        <TableHead className="text-right">已记金额</TableHead>
                        <TableHead>状态</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ledger.map((r) => (
                        <TableRow key={`${r.kind}-${r.id}`}>
                          <TableCell className="text-xs whitespace-nowrap">{r.date || '—'}</TableCell>
                          <TableCell className="text-xs">
                            {{ outsource: '外协', purchase: '采购', freight: '运费' }[r.kind] || r.kind}
                          </TableCell>
                          <TableCell className="font-medium text-xs">{r.orderCode || '—'}</TableCell>
                          <TableCell className="text-xs max-w-[200px] truncate">{r.customer ? `${r.customer} · ` : ''}{r.product}</TableCell>
                          <TableCell className="text-right text-sm">
                            {r.unsettled ? <span className="text-amber-600">待对账</span> : fmtMoney(r.amount)}
                          </TableCell>
                          <TableCell className="text-xs">
                            {r.alreadyReconciled ? <Badge className="bg-emerald-600 hover:bg-emerald-600">已挂账</Badge>
                              : r.unsettled ? <Badge variant="secondary">待挂</Badge>
                              : <span className="text-slate-400">有金额未对</span>}
                          </TableCell>
                        </TableRow>
                      ))}
                      {ledger.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center text-slate-400 py-8 text-sm">
                            暂无线索：外发完成时请选协作厂名；挂账时也可搜索任意订单号
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {canEdit && bill.status !== 'confirmed' && (
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Checkbox id="allowDiff" checked={allowDiff} onCheckedChange={(v) => setAllowDiff(!!v)} />
                      <Label htmlFor="allowDiff" className="text-sm font-normal">允许带红/黄差异结案（须写原因）</Label>
                    </div>
                    <Input placeholder="结案备注（可选）" value={confirmNote} onChange={(e) => setConfirmNote(e.target.value)} />
                    <Button disabled={busy} onClick={() => void confirm()}>
                      <Check className="h-4 w-4 mr-1" /> 确认本期对账
                    </Button>
                  </CardContent>
                </Card>
              )}

              {canEdit && bill.status === 'confirmed' && (
                <Button variant="outline" size="sm" disabled={busy} onClick={async () => {
                  const r = await api.unconfirmVendorBill(bill.id);
                  setBill(r.bill);
                  await loadList();
                }}>撤销确认（继续改）</Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* 新建 */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>收一张账单</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>合作方</Label>
              <Select value={vendorId} onValueChange={setVendorId}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="选择供应商" /></SelectTrigger>
                <SelectContent>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}（{VENDOR_TYPE_NAME[v.type] || v.type}）
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>账期开始</Label>
                <Input type="date" className="mt-1" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} />
              </div>
              <div>
                <Label>账期结束</Label>
                <Input type="date" className="mt-1" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>对方总额（可选，也可稍后填）</Label>
              <Input type="number" className="mt-1" value={statementTotal} onChange={(e) => setStatementTotal(e.target.value)} placeholder="如 8800" />
            </div>
            <p className="text-xs text-slate-400">创建后导入对方明细，再逐行挂到我们的订单（成本按对方金额事后写入）。</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button disabled={busy || !vendorId} onClick={() => void createBill()}>创建并打开</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 粘贴 */}
      <Dialog open={pasteOpen} onOpenChange={setPasteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader><DialogTitle>粘贴对方明细</DialogTitle></DialogHeader>
          <p className="text-xs text-slate-500">从 Excel 复制几列粘进来即可（建议含：日期、摘要、金额；有订单号更好）。</p>
          <Textarea
            className="min-h-[200px] font-mono text-xs"
            placeholder={'2026-01-15\t封面印刷\t6000\n2026-02-20\t内页\t6400'}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPasteOpen(false)}>取消</Button>
            <Button disabled={busy || !pasteText.trim()} onClick={() => void importPaste()}>导入并匹配</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 挂订单（滞后结算） */}
      <Dialog open={!!bindLine} onOpenChange={(o) => { if (!o) setBindLine(null); }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader><DialogTitle>挂到订单并写入成本</DialogTitle></DialogHeader>
          <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
            <div className="font-medium">{bindLine?.summary}</div>
            <div className="text-slate-600 mt-0.5">
              对方金额 <b className="text-slate-900">{fmtMoney(bindLine?.amount ?? 0)}</b>
              {bindLine?.lineDate ? ` · ${bindLine.lineDate}` : ''}
              —— 将按此金额写入所选订单
            </div>
          </div>
          <div>
            <Label className="text-xs">搜订单号 / 客户 / 产品</Label>
            <Input
              className="mt-1"
              placeholder="如 ZJ-2026-001 或客户名"
              value={orderQ}
              onChange={(e) => setOrderQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void searchSettle(orderQ);
              }}
            />
            <Button size="sm" variant="secondary" className="mt-2" disabled={settleLoading} onClick={() => void searchSettle(orderQ)}>
              {settleLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
              搜索
            </Button>
          </div>
          <div className="max-h-[360px] overflow-y-auto space-y-2">
            {settleOrders.map((o) => (
              <div key={o.orderId} className="rounded border p-2.5 space-y-1.5">
                <div className="text-sm font-medium">{o.orderCode} · {o.customer}</div>
                <div className="text-xs text-slate-500">{o.product} · {o.quantity}{o.unit}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {o.targets.filter((t) => !t.alreadyReconciled).map((t) => (
                    <Button
                      key={`${t.kind}-${t.id}`}
                      size="sm"
                      className="h-7 text-xs"
                      disabled={busy}
                      onClick={() => bindLine && void resolve(bindLine, 'settle_to_order', {
                        matchedKind: t.kind,
                        matchedId: t.id,
                        orderId: o.orderId,
                        orderCode: o.orderCode,
                      })}
                    >
                      挂到{t.label}{t.currentAmount ? `（现 ${fmtMoney(t.currentAmount)}）` : ''}
                    </Button>
                  ))}
                  {o.targets.every((t) => t.alreadyReconciled) && (
                    <span className="text-xs text-slate-400">该单相关环节已对过账</span>
                  )}
                </div>
              </div>
            ))}
            {!settleLoading && settleOrders.length === 0 && (
              <div className="text-sm text-slate-400 py-8 text-center">
                输入订单号搜索；或先在外发完成时选好协作厂，会自动出现在线索里
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
