import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Film } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order, OrderFile, User } from '@/types';
import { Button } from '@/components/ui/button';

const MAX_COUNT = 5;
const MAX_SIZE = 10 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime';

function isVideo(f: OrderFile) {
  return (f.mime || '').startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name || f.path);
}

function fmtSize(n: number) {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)}KB`;
  return `${(n / (1024 * 1024)).toFixed(1)}MB`;
}

interface Props {
  order: Order;
  user: User;
  /** 关联当前完成环节 */
  nodeKey?: string;
  compact?: boolean;
}

export default function OrderAttachments({ order, user, nodeKey, compact }: Props) {
  const { uploadOrderFiles, deleteOrderFile } = useStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const files = order.files ?? [];
  const canDelete = (f: OrderFile) => f.uploadedBy === user.name || user.role === 'admin';

  const onPick = async (list: FileList | null) => {
    if (!list?.length) return;
    const arr = Array.from(list);
    if (arr.length > MAX_COUNT) {
      toast.error(`一次最多选 ${MAX_COUNT} 个文件`);
      return;
    }
    for (const f of arr) {
      if (f.size > MAX_SIZE) {
        toast.error(`${f.name} 超过 10MB`);
        return;
      }
      if (!/^(image|video)\//.test(f.type)) {
        toast.error(`${f.name} 不是图片或视频`);
        return;
      }
    }
    setUploading(true);
    try {
      await uploadOrderFiles(order.id, arr, { nodeKey, kind: nodeKey ? 'node' : 'other' });
      toast.success(`已上传 ${arr.length} 个`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '上传失败');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDelete = async (f: OrderFile) => {
    try {
      await deleteOrderFile(order.id, f.id);
      toast.success('已删除');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '删除失败');
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className={compact ? 'text-sm text-slate-600' : 'text-sm text-slate-500'}>
          可传图片/视频，每次最多 {MAX_COUNT} 个，每个不超过 10MB
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => void onPick(e.target.files)}
          />
          <Button
            type="button"
            variant="outline"
            size={compact ? 'sm' : 'default'}
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <ImagePlus className="h-4 w-4 mr-1.5" />}
            {uploading ? '上传中…' : '上传图片/视频'}
          </Button>
        </div>
      </div>

      {files.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-sm text-slate-400">
          还没有附件
        </div>
      ) : (
        <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
          {files.map((f) => (
            <div key={f.id} className="relative group rounded-xl border bg-white overflow-hidden">
              <a href={f.url} target="_blank" rel="noreferrer" className="block aspect-square bg-slate-100">
                {isVideo(f) ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-500">
                    <Film className="h-8 w-8" />
                    <span className="text-xs px-2 text-center truncate w-full">{f.name}</span>
                    <video src={f.url} className="absolute inset-0 h-full w-full object-cover opacity-40" muted playsInline />
                  </div>
                ) : (
                  <img src={f.url} alt={f.name} className="h-full w-full object-cover" loading="lazy" />
                )}
              </a>
              <div className="px-2 py-1.5 text-[11px] text-slate-500 flex items-center justify-between gap-1">
                <span className="truncate">{f.uploadedBy} · {fmtSize(f.size)}</span>
                {canDelete(f) && (
                  <button
                    type="button"
                    className="shrink-0 text-slate-400 hover:text-red-600 p-0.5"
                    title="删除"
                    onClick={() => void onDelete(f)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
