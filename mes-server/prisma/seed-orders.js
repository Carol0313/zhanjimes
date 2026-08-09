// 示例订单种子（演示数据，与前端原型一致）
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const NODE_KEYS = ['entry','craft','proofing','purchase','printing','finishing','receive','diecut','assembly','qc','stocking','delivery'];

function nodes(doneUntil, planned, extras = {}) {
  return NODE_KEYS.map((key, i) => {
    const ex = extras[key] ?? {};
    const skipped = !!ex.skip;
    const done = i < doneUntil || skipped;
    return {
      key,
      status: skipped ? 'skipped' : done ? 'done' : 'pending',
      plannedDate: planned[i],
      completedAt: done && !skipped ? `${planned[i]}T10:30:00` : undefined,
      completedBy: done && !skipped ? '演示数据' : undefined,
      actualQty: ex.actualQty,
      defectQty: ex.defectQty,
      defectAction: ex.defectAction,
      vendor: ex.vendor,
      outsourceFee: ex.outsourceFee,
      expectReturn: ex.expectReturn,
    };
  });
}

function item(material, spec, quantity, unit, supplier, price, expectedDate, status = 'pending') {
  return {
    material, spec, quantity, unit, supplier, price, expectedDate, status,
    receivedAt: status === 'received' ? `${expectedDate}T09:00:00` : undefined,
    receivedBy: status === 'received' ? '李东' : undefined,
  };
}

const ORDERS = [
  {
    code: 'ZJ-2026-001', customer: '杭州知味观食品', product: '月饼礼盒（天地盖）',
    quantity: 5000, unit: '个', specs: '350g白卡对裱，四色印刷+烫金+覆哑膜，含内托',
    designStatus: '客户提供完整稿', saleAmount: 86000, deadline: '2026-08-20',
    createdById: 'seed-李校峰', createdByName: '李校峰', createdAt: new Date('2026-07-28T09:12:00'),
    knifeMoldFee: 1800, freight: 1200, freightPayer: 'zhanji', pieceRate: 0.35,
    nodes: nodes(6, ['2026-07-28','2026-07-30','2026-08-01','2026-08-03','2026-08-06','2026-08-10','2026-08-12','2026-08-14','2026-08-16','2026-08-17','2026-08-18','2026-08-20'],
      { printing: { vendor: '宏图印刷厂', outsourceFee: 9500, expectReturn: '2026-08-11' }, receive: { actualQty: 5100 } }),
    items: [
      item('白卡纸', '350g 787×1092', 5200, '张', '金光纸业', 1.85, '2026-08-04', 'received'),
      item('哑膜', 'BOPP 21μm', 40, 'kg', '广东薄膜科技', 28, '2026-08-05', 'received'),
    ],
  },
  {
    code: 'ZJ-2026-002', customer: '宁波海曙化妆品', product: '精华液彩盒',
    quantity: 20000, unit: '个', specs: '300g银卡，四色+逆向UV，自动糊盒',
    designStatus: '半成品稿需处理', saleAmount: 54000, deadline: '2026-08-15',
    createdById: 'seed-方建柱', createdByName: '方建柱', createdAt: new Date('2026-08-01T14:40:00'),
    knifeMoldFee: 0, freight: 800, freightPayer: 'customer', pieceRate: 0.18,
    nodes: nodes(4, ['2026-08-01','2026-08-03','2026-08-04','2026-08-06','2026-08-09','2026-08-11','2026-08-12','2026-08-13','2026-08-14','2026-08-14','2026-08-15','2026-08-15'],
      { printing: { vendor: '精工印刷厂', outsourceFee: 6200, expectReturn: '2026-08-10' }, finishing: { vendor: '亮彩UV厂', outsourceFee: 2400, expectReturn: '2026-08-12' } }),
    items: [item('银卡纸', '300g 889×1194', 6800, '张', '太阳纸业', 2.4, '2026-08-08', 'received')],
  },
  {
    code: 'ZJ-2026-003', customer: '绍兴黄酒集团', product: '黄酒手提纸箱',
    quantity: 8000, unit: '个', specs: '五层瓦楞 BE坑，水墨两色，模切成型（无烫金/UV）',
    designStatus: '需展吉设计', saleAmount: 41600, deadline: '2026-08-25',
    createdById: 'seed-李校峰', createdByName: '李校峰', createdAt: new Date('2026-08-05T10:05:00'),
    knifeMoldFee: 2200, freight: 1500, freightPayer: 'zhanji', pieceRate: 0.25,
    nodes: nodes(1, ['2026-08-05','2026-08-08','2026-08-10','2026-08-13','2026-08-16','2026-08-18','2026-08-20','2026-08-21','2026-08-22','2026-08-23','2026-08-24','2026-08-25']),
    items: [item('瓦楞纸板', '五层BE坑 1400×1000', 8300, '张', '荣成纸业', 3.1, '2026-08-14')],
  },
  {
    code: 'ZJ-2026-004', customer: '杭州知味观食品', product: '糕点自封袋（彩印）',
    quantity: 30000, unit: '个', specs: 'PET/PE复合袋，八色凹印，无烫金/UV',
    designStatus: '客户提供完整稿', saleAmount: 27000, deadline: '2026-08-06',
    createdById: 'seed-方建柱', createdByName: '方建柱', createdAt: new Date('2026-07-20T11:20:00'),
    completed: true,
    knifeMoldFee: 0, freight: 600, freightPayer: 'customer', pieceRate: 0.08,
    nodes: nodes(12, ['2026-07-20','2026-07-22','2026-07-23','2026-07-25','2026-07-28','2026-07-30','2026-08-01','2026-08-02','2026-08-03','2026-08-04','2026-08-05','2026-08-06'],
      { printing: { vendor: '宏图印刷厂', outsourceFee: 4800, expectReturn: '2026-07-29' }, finishing: { skip: true },
        receive: { actualQty: 30200 }, diecut: { actualQty: 30100 }, assembly: { actualQty: 29950 },
        qc: { actualQty: 29800, defectQty: 150, defectAction: '报废' }, stocking: { actualQty: 29800 } }),
    items: [item('PET/PE复合膜', '12μm+50μm', 420, 'kg', '无锡复合材料', 18.5, '2026-07-25', 'received')],
  },
];

// 清空旧订单再灌入
await prisma.orderNode.deleteMany();
await prisma.purchaseItem.deleteMany();
await prisma.order.deleteMany();

for (const o of ORDERS) {
  const { nodes: ns, items: its, ...data } = o;
  await prisma.order.create({
    data: { ...data, nodes: { create: ns }, items: { create: its } },
  });
  console.log(`✓ ${o.code} ${o.product}`);
}

// 演示公共成本与对账单
await prisma.publicCost.upsert({
  where: { month: '2026-07' },
  update: {},
  create: { month: '2026-07', rent: 12000, utilities: 3800, depreciation: 5000, salaries: 26000, supplies: 2200 },
});
console.log('✓ 公共成本 2026-07');

console.log('示例数据完成');
await prisma.$disconnect();
