// 种子用户：真实团队账号，初始密码统一 zj2026（首次登录后应修改）
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const USERS = [
  { name: '李校峰', role: 'admin', title: '老板 · 下单/工艺/设计/外协/物流' },
  { name: '方建柱', role: 'admin', title: '老板 · 下单/采购' },
  { name: '阿德', role: 'director', title: '厂长 · 生产方案/打样/派工/质检' },
  { name: '清莲', role: 'finance', title: '财务 · 对账/辅料/公共成本' },
  { name: '李东', role: 'warehouse', title: '仓管 · 收料点数/入库/发货' },
  { name: '李连', role: 'diecut', title: '模切机长' },
  { name: '线长A', role: 'line', title: '流水线线长（姓名待补）' },
  { name: '线长B', role: 'line', title: '流水线线长（姓名待补）' },
];

const hash = await bcrypt.hash('123456a', 10);

for (const u of USERS) {
  await prisma.user.upsert({
    where: { id: `seed-${u.name}` },
    update: { role: u.role, title: u.title },
    create: { id: `seed-${u.name}`, ...u, passwordHash: hash },
  });
  console.log(`✓ ${u.name}（${u.role}）`);
}

console.log('\n种子完成，初始密码: 123456a');
await prisma.$disconnect();
