import type { Order } from '@/types';
import { fmtDate, fmtMoney } from '@/types';
import * as XLSX from 'xlsx';

/** 打印用订单存档（屏幕隐藏，打印时显示） */
export function OrderPrintSheet({ order, showSale }: { order: Order; showSale: boolean }) {
  const products = order.products?.length
    ? order.products
    : [{ id: 'legacy', name: order.product, quantity: order.quantity, unit: order.unit, unitPrice: order.unitPrice ?? null, specs: '' }];

  return (
    <div className="order-print-sheet hidden print:block text-black bg-white p-6 text-sm">
      <div className="text-center border-b-2 border-black pb-3 mb-4">
        <div className="text-xl font-bold tracking-wide">展吉包装 · 生产订单单</div>
        <div className="text-xs text-slate-600 mt-1">纸质存档 · 请妥善保存</div>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-2 mb-4">
        <div><span className="text-slate-500">订单编号：</span><b>{order.code}</b></div>
        <div><span className="text-slate-500">交期：</span><b>{fmtDate(order.deadline)}</b></div>
        <div><span className="text-slate-500">客户：</span><b>{order.customer}</b></div>
        <div><span className="text-slate-500">录单：</span>{order.createdByName || '—'}</div>
        <div className="col-span-2"><span className="text-slate-500">规格工艺：</span>{order.specs || '—'}</div>
        {order.specialReq && (
          <div className="col-span-2"><span className="text-slate-500">特殊要求：</span>{order.specialReq}</div>
        )}
        {showSale && (
          <div>
            <span className="text-slate-500">订单金额：</span>
            {order.saleAmount != null && order.saleAmount > 0 ? fmtMoney(order.saleAmount) : '—'}
          </div>
        )}
      </div>

      <div className="font-semibold mb-1">产品明细</div>
      <table className="w-full border-collapse mb-4">
        <thead>
          <tr className="border-b border-black">
            <th className="text-left py-1.5 pr-2">产品名称</th>
            <th className="text-left py-1.5 px-2">盒型</th>
            <th className="text-left py-1.5 px-2">尺寸mm</th>
            <th className="text-right py-1.5 px-2">数量</th>
            <th className="text-left py-1.5 px-2">单位</th>
            {showSale && <th className="text-right py-1.5 pl-2">单价</th>}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className="border-b border-slate-300">
              <td className="py-1.5 pr-2">{p.name}</td>
              <td className="py-1.5 px-2">{('boxType' in p && p.boxType) || '—'}</td>
              <td className="py-1.5 px-2">{('sizeMm' in p && p.sizeMm) || '—'}</td>
              <td className="text-right py-1.5 px-2">{p.quantity.toLocaleString()}</td>
              <td className="py-1.5 px-2">{p.unit}</td>
              {showSale && (
                <td className="text-right py-1.5 pl-2">
                  {p.unitPrice != null && p.unitPrice > 0 ? `¥${p.unitPrice}` : '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="font-semibold mb-1">材料需求</div>
      {order.purchaseItems.length === 0 ? (
        <div className="text-slate-500 mb-4">无</div>
      ) : (
        <table className="w-full border-collapse mb-6">
          <thead>
            <tr className="border-b border-black">
              <th className="text-left py-1.5 pr-2">材料</th>
              <th className="text-left py-1.5 px-2">规格</th>
              <th className="text-right py-1.5 px-2">数量</th>
              <th className="text-left py-1.5 pl-2">单位</th>
            </tr>
          </thead>
          <tbody>
            {order.purchaseItems.map((pi) => (
              <tr key={pi.id} className="border-b border-slate-300">
                <td className="py-1.5 pr-2">{pi.material}{pi.inStock ? '（现货）' : ''}</td>
                <td className="py-1.5 px-2">{pi.spec || '—'}</td>
                <td className="text-right py-1.5 px-2">{pi.quantity.toLocaleString()}</td>
                <td className="py-1.5 pl-2">{pi.unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="grid grid-cols-3 gap-8 mt-10 text-xs">
        <div>业务签字：____________</div>
        <div>工艺确认：____________</div>
        <div>日期：____年__月__日</div>
      </div>
    </div>
  );
}

export function printOrder() {
  window.print();
}

/** 导出订单存档 Excel（无售价权限时不写单价列） */
export function exportOrderExcel(order: Order, showSale: boolean) {
  const products = order.products?.length
    ? order.products
    : [{ name: order.product, quantity: order.quantity, unit: order.unit, unitPrice: order.unitPrice ?? null }];

  const header = showSale
    ? ['订单号', '客户', '交期', '产品名称', '盒型', '尺寸mm', '数量', '单位', '单价', '规格工艺', '特殊要求', '材料需求']
    : ['订单号', '客户', '交期', '产品名称', '盒型', '尺寸mm', '数量', '单位', '规格工艺', '特殊要求', '材料需求'];

  const materialsText = order.purchaseItems
    .map((pi) => `${pi.material}${pi.spec ? `(${pi.spec})` : ''}×${pi.quantity}${pi.unit}${pi.inStock ? '[现货]' : ''}`)
    .join('；') || '—';

  const rows = products.map((p, i) => {
    const boxType = 'boxType' in p ? (p.boxType || '') : '';
    const sizeMm = 'sizeMm' in p ? (p.sizeMm || '') : '';
    const base = [
      i === 0 ? order.code : '',
      i === 0 ? order.customer : '',
      i === 0 ? order.deadline : '',
      p.name,
      boxType,
      sizeMm,
      p.quantity,
      p.unit,
    ];
    if (showSale) {
      base.push(p.unitPrice != null && p.unitPrice > 0 ? p.unitPrice : '');
    }
    base.push(
      i === 0 ? (order.specs || '—') : '',
      i === 0 ? (order.specialReq || '—') : '',
      i === 0 ? materialsText : '',
    );
    return base;
  });

  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  ws['!cols'] = header.map((h) => ({ wch: Math.max(10, h.length * 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '订单存档');
  const safeCustomer = order.customer.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
  XLSX.writeFile(wb, `${order.code}-${safeCustomer}.xlsx`);
}
