import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useStore } from '@/store/AppContext';
import type { Order, User } from '@/types';
import { nodeDefsFor, ROLES, sampleNeedsAssign } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Row = { key: string; title: string; assigneeName: string; plannedDate: string; instruction: string };

function defaultName(users: User[], role: string, ownerLabel: string, existing?: string): string {
  if (existing?.trim()) return existing.trim();
  const names = ownerLabel.split(/[、/]/).map((s) => s.trim()).filter(Boolean);
  for (const name of names) {
    if (users.some((u) => u.name === name)) return name;
  }
  return users.find((u) => u.role === role)?.name || names[0] || '';
}

interface Props {
  order: Order;
  /** 强制展开编辑（如新建后带 ?assign=1） */
  forceEdit?: boolean;
}

export default function AssignSamplePanel({ order, forceEdit }: Props) {
  const { user, users, assignOrderNodes } = useStore();
  const defs = nodeDefsFor(order.kind);
  const waiting = sampleNeedsAssign(order);
  const canEdit = user?.role === 'admin' && !order.completed;
  const [editing, setEditing] = useState(Boolean(forceEdit) || waiting);
  const [saving, setSaving] = useState(false);

  const editableNodes = useMemo(
    () => order.nodes.filter((n) => n.status === 'pending'),
    [order.nodes],
  );

  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    setRows(
      editableNodes.map((n) => {
        const def = defs.find((d) => d.key === n.key)!;
        return {
          key: n.key,
          title: (n.title || '').trim() || def.name,
          assigneeName: defaultName(users, def.role, def.ownerLabel, n.assigneeName),
          plannedDate: (n.plannedDate || '').slice(0, 10),
          instruction: n.instruction || '',
        };
      }),
    );
  }, [order.id, editableNodes, defs, users]);

  useEffect(() => {
    if (forceEdit || waiting) setEditing(true);
  }, [forceEdit, waiting]);

  if (!canEdit || editableNodes.length === 0) return null;

  const setRow = (key: string, patch: Partial<Row>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const save = async () => {
    if (rows.some((r) => !r.title.trim())) {
      toast.error('每个环节都要填写事项名称');
      return;
    }
    if (rows.some((r) => !r.assigneeName.trim())) {
      toast.error('每个环节都要填写负责人');
      return;
    }
    setSaving(true);
    try {
      await assignOrderNodes(
        order.id,
        rows.map((r) => {
          const name = r.assigneeName.trim();
          const hit = users.find((u) => u.name === name);
          return {
            key: r.key,
            title: r.title.trim(),
            assigneeId: hit?.id ?? null,
            assigneeName: name,
            plannedDate: r.plannedDate,
            instruction: r.instruction.trim(),
          };
        }),
      );
      toast.success('已分配，相关人员会收到提醒');
      setEditing(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          调整环节分配
        </Button>
      </div>
    );
  }

  return (
    <Card className={waiting ? 'border-amber-400 border-2' : 'border-slate-200'}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">
          {waiting ? '请指定各环节的人与事' : '调整环节分配'}
        </CardTitle>
        <p className="text-sm text-slate-500 mt-1">事项名称自己写；负责人可点选或直接填姓名。保存后对方才会收到待办。</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.map((row, idx) => {
          const listId = `assignee-${order.id}-${row.key}`;
          return (
            <div key={row.key} className="rounded-xl border bg-slate-50/80 p-4 space-y-3">
              <div>
                <Label>事项 *</Label>
                <Input
                  className="h-11 mt-1 bg-white font-medium text-base"
                  value={row.title}
                  onChange={(e) => setRow(row.key, { title: e.target.value })}
                  placeholder={`第 ${idx + 1} 环要办的事，如：安排打样`}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>负责人 *</Label>
                  <Input
                    className="h-11 mt-1 bg-white"
                    list={listId}
                    value={row.assigneeName}
                    onChange={(e) => setRow(row.key, { assigneeName: e.target.value })}
                    placeholder="选择或填写姓名"
                    autoComplete="off"
                  />
                  <datalist id={listId}>
                    {users.map((u) => (
                      <option key={u.id} value={u.name}>
                        {ROLES[u.role]?.name || u.role}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <Label>计划完成日</Label>
                  <Input
                    type="date"
                    className="h-11 mt-1 bg-white"
                    value={row.plannedDate}
                    onChange={(e) => setRow(row.key, { plannedDate: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>补充说明（选填）</Label>
                <Textarea
                  className="mt-1 min-h-[72px] bg-white"
                  value={row.instruction}
                  onChange={(e) => setRow(row.key, { instruction: e.target.value })}
                  placeholder="还可以写具体怎么做、注意事项"
                />
              </div>
            </div>
          );
        })}
        <div className="flex justify-end gap-2">
          {!waiting && (
            <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>取消</Button>
          )}
          <Button className="bg-amber-600 hover:bg-amber-700" onClick={() => void save()} disabled={saving}>
            {saving ? '保存中…' : '确认分配'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
