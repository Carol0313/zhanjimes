import { useMemo, useRef, useState } from 'react';
import { Camera, Loader2, PackageCheck, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/api/client';
import { useStore } from '@/store/AppContext';
import type { Order, PurchaseItem } from '@/types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';

type OcrItem = {
  name: string;
  spec: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  amount: number | null;
};

type PendingRow = { order: Order | null; item: PurchaseItem };

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读图失败'));
    reader.readAsDataURL(file);
  });
}

/** 压缩到最长边 1600，减少上传体积 */
async function compressImage(file: File): Promise<string> {
  const raw = await fileToDataUrl(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const max = 1600;
      let { width, height } = img;
      if (width > max || height > max) {
        const r = Math.min(max / width, max / height);
        width = Math.round(width * r);
        height = Math.round(height * r);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(raw); return; }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => resolve(raw);
    img.src = raw;
  });
}

function matchScore(ocrName: string, material: string) {
  const a = ocrName.replace(/\s+/g, '').toLowerCase();
  const b = material.replace(/\s+/g, '').toLowerCase();
  if (!a || !b) return 0;
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) return 80;
  let hit = 0;
  for (const ch of a) if (b.includes(ch)) hit += 1;
  return Math.round((hit / Math.max(a.length, 1)) * 50);
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  pending: PendingRow[];
}

export default function ReceiveOcrDialog({ open, onOpenChange, pending }: Props) {
  const { user, refresh, uploadOrderFiles } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [hint, setHint] = useState('');
  const [meta, setMeta] = useState<{ supplier?: string; date?: string; plate?: string }>({});
  const [ocrItems, setOcrItems] = useState<OcrItem[]>([]);
  // 勾选的待收货采购项 id
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const suggestions = useMemo(() => {
    return ocrItems.map((oi) => {
      const ranked = pending
        .map((p) => ({ ...p, score: matchScore(oi.name, p.item.material) }))
        .filter((p) => p.score >= 30)
        .sort((a, b) => b.score - a.score);
      return { ocr: oi, best: ranked[0] ?? null, candidates: ranked.slice(0, 3) };
    });
  }, [ocrItems, pending]);

  const reset = () => {
    setPreview(null);
    setScanning(false);
    setConfirming(false);
    setHint('');
    setMeta({});
    setOcrItems([]);
    setSelected(new Set());
    if (inputRef.current) inputRef.current.value = '';
  };

  const onPick = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('请拍照片（不要选视频）');
      return;
    }
    setScanning(true);
    setHint('');
    setOcrItems([]);
    setSelected(new Set());
    try {
      const dataUrl = await compressImage(file);
      setPreview(dataUrl);
      const r = await api.ocrDelivery(dataUrl);
      setHint(r.parsed.rawHint || '请核对下面内容，对的就勾上，再点确认');
      setMeta({
        supplier: r.parsed.supplier,
        date: r.parsed.date,
        plate: r.parsed.plate,
      });
      setOcrItems(r.parsed.items || []);
      // 自动勾上匹配到的待收货项
      const auto = new Set<string>();
      for (const oi of r.parsed.items || []) {
        let best: PendingRow | null = null;
        let bestScore = 0;
        for (const p of pending) {
          const s = matchScore(oi.name, p.item.material);
          if (s > bestScore) { bestScore = s; best = p; }
        }
        if (best && bestScore >= 40) auto.add(best.item.id);
      }
      setSelected(auto);
      if (!(r.parsed.items || []).length) {
        toast.message('没认出明细，请重新拍清楚一点，或下面手动勾选要收的货');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '识别失败');
    } finally {
      setScanning(false);
    }
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirm = async () => {
    if (selected.size === 0) {
      toast.error('请至少勾选一项要收的货');
      return;
    }
    setConfirming(true);
    try {
      const rows = pending.filter((p) => selected.has(p.item.id));
      // 用 OCR 数量覆盖（若匹配到）
      const payload = rows.map((p) => {
        const sug = suggestions.find((s) => s.best?.item.id === p.item.id);
        const qty = sug?.ocr.quantity && sug.ocr.quantity > 0 ? sug.ocr.quantity : undefined;
        return { itemId: p.item.id, orderId: p.order?.id ?? null, quantity: qty };
      });
      const note = [meta.supplier && `供应商 ${meta.supplier}`, meta.plate && `车牌 ${meta.plate}`, hint]
        .filter(Boolean)
        .join('；');
      await api.confirmReceive(payload, note);

      // 送货单照片挂到相关订单
      if (preview) {
        const blob = await (await fetch(preview)).blob();
        const file = new File([blob], `送货单-${Date.now()}.jpg`, { type: 'image/jpeg' });
        const orderIds = [...new Set(rows.map((r) => r.order?.id).filter(Boolean))] as string[];
        for (const oid of orderIds.slice(0, 3)) {
          try {
            await uploadOrderFiles(oid, [file], { kind: 'receipt' });
          } catch { /* 忽略单张挂接失败 */ }
        }
      }

      toast.success(`收货完成，共 ${payload.length} 项`);
      await refresh();
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '确认失败');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">拍照收货</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-base text-slate-600">
            {user?.name || '师傅'}，对着送货单拍一张清楚的照片，系统帮你认字，你核对后点确认就行。
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
          />

          <Button
            type="button"
            size="lg"
            className="w-full h-14 text-lg"
            disabled={scanning}
            onClick={() => inputRef.current?.click()}
          >
            {scanning ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <Camera className="h-5 w-5 mr-2" />}
            {scanning ? '正在认字…' : preview ? '重新拍一张' : '打开相机拍照'}
          </Button>

          {preview && (
            <img src={preview} alt="送货单" className="w-full rounded-xl border object-contain max-h-56 bg-slate-50" />
          )}

          {hint && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-base text-amber-900">
              {hint}
              {(meta.supplier || meta.plate) && (
                <div className="mt-1 text-sm text-amber-800/80">
                  {[meta.supplier, meta.date, meta.plate].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          )}

          {ocrItems.length > 0 && (
            <div className="space-y-2">
              <div className="text-base font-semibold text-slate-800">单子上写的货</div>
              {suggestions.map(({ ocr, best }, i) => (
                <div key={i} className="rounded-xl border bg-white p-3 text-base">
                  <div className="font-bold text-slate-900">{ocr.name}</div>
                  <div className="text-slate-600 mt-0.5">
                    {ocr.quantity > 0 ? `${ocr.quantity} ${ocr.unit}` : '数量看不清'}
                    {ocr.spec ? ` · ${ocr.spec}` : ''}
                  </div>
                  <div className="text-sm text-slate-500 mt-1">
                    {best
                      ? <>对上系统里的：<b>{best.item.material}</b>{best.order ? `（${best.order.code}）` : '（公共）'}</>
                      : '没自动对上，请在下面手动勾选'}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-base font-semibold text-slate-800">勾选要收进厂的货</div>
            {pending.length === 0 ? (
              <div className="text-slate-400 text-sm py-4 text-center">当前没有待收货的采购项</div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {pending.map(({ order, item }) => (
                  <label
                    key={item.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer ${
                      selected.has(item.id) ? 'border-emerald-500 bg-emerald-50' : 'bg-white'
                    }`}
                  >
                    <Checkbox
                      checked={selected.has(item.id)}
                      onCheckedChange={() => toggle(item.id)}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-slate-900">{item.material}</div>
                      <div className="text-sm text-slate-500">
                        {item.quantity.toLocaleString()} {item.unit}
                        {order ? ` · ${order.code}` : ' · 公共材料'}
                        {item.supplier ? ` · ${item.supplier}` : ''}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            size="lg"
            className="w-full h-14 text-lg bg-emerald-600 hover:bg-emerald-700"
            disabled={confirming || selected.size === 0 || scanning}
            onClick={() => void confirm()}
          >
            {confirming ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <PackageCheck className="h-5 w-5 mr-2" />}
            确认收货（{selected.size}）
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => { reset(); onOpenChange(false); }}>
            <RefreshCw className="h-4 w-4 mr-1.5" /> 取消
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
