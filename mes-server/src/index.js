// 展吉包装 MES 后端 · 入口
// 阶段一：认证 + 权限中间件 + 健康检查
import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import orderRoutes from './routes/orders.js';
import aiRoutes from './routes/ai.js';
import costRoutes from './routes/costs.js';
import vendorRoutes from './routes/vendors.js';
import customerRoutes from './routes/customers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_ROOT = path.resolve(__dirname, '../uploads');
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });

const prisma = new PrismaClient();
const app = Fastify({ logger: true, bodyLimit: 55 * 1024 * 1024 });

const JWT_SECRET = process.env.JWT_SECRET || 'zhanji-dev-secret-change-in-production';
const PORT = Number(process.env.PORT || 8300);

await app.register(cors, { origin: true });
await app.register(jwt, { secret: JWT_SECRET });
await app.register(multipart, {
  limits: {
    files: 5,
    fileSize: 10 * 1024 * 1024, // 单文件 10MB
  },
});
await app.register(fastifyStatic, {
  root: UPLOAD_ROOT,
  prefix: '/uploads/',
  decorateReply: false,
});
app.decorate('prisma', prisma);
app.decorate('uploadRoot', UPLOAD_ROOT);

// 认证装饰器：请求必须带有效 token
app.decorate('authenticate', async (request, reply) => {
  try {
    await request.jwtVerify();
  } catch {
    reply.code(401).send({ error: '未登录或登录已过期' });
  }
});

// 权限装饰器：限定角色
app.decorate('requireRole', (roles) => async (request, reply) => {
  try {
    await request.jwtVerify();
  } catch {
    return reply.code(401).send({ error: '未登录或登录已过期' });
  }
  if (!roles.includes(request.user.role)) {
    return reply.code(403).send({ error: '无权访问' });
  }
});

// ---------- 健康检查 ----------
app.get('/api/health', async () => ({ ok: true, service: 'zhanji-mes', time: new Date().toISOString() }));

// ---------- 登录页的账号列表（公开，不含敏感信息） ----------
app.get('/api/auth/accounts', async () => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, role: true, title: true },
    orderBy: { createdAt: 'asc' },
  });
  return { users };
});

// ---------- 登录 ----------
app.post('/api/auth/login', async (request, reply) => {
  const { name, password } = request.body ?? {};
  if (!name || !password) return reply.code(400).send({ error: '请输入姓名和密码' });

  const user = await prisma.user.findFirst({ where: { name } });
  if (!user) return reply.code(401).send({ error: '用户不存在' });

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return reply.code(401).send({ error: '密码错误' });

  const token = app.jwt.sign({ id: user.id, name: user.name, role: user.role }, { expiresIn: '7d' });
  await prisma.operationLog.create({
    data: { userId: user.id, userName: user.name, action: 'login', detail: '登录系统' },
  });
  return { token, user: { id: user.id, name: user.name, role: user.role, title: user.title } };
});

// ---------- 当前用户 ----------
app.get('/api/auth/me', { preHandler: [app.authenticate] }, async (request) => {
  const user = await prisma.user.findUnique({
    where: { id: request.user.id },
    select: { id: true, name: true, role: true, title: true, phone: true },
  });
  return { user };
});

// ---------- 用户列表（仅 admin） ----------
app.get('/api/users', { preHandler: [app.requireRole(['admin'])] }, async () => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, role: true, title: true, phone: true },
    orderBy: { createdAt: 'asc' },
  });
  return { users };
});

const VALID_ROLES = ['admin', 'director', 'finance', 'warehouse', 'diecut', 'line'];

// ---------- 调整用户角色/职责（仅 admin） ----------
app.patch('/api/users/:id', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
  const { role, title } = request.body ?? {};
  const target = await prisma.user.findUnique({ where: { id: request.params.id } });
  if (!target) return reply.code(404).send({ error: '用户不存在' });
  if (role !== undefined) {
    if (!VALID_ROLES.includes(role)) return reply.code(400).send({ error: '角色无效' });
    if (target.id === request.user.id && role !== 'admin') {
      return reply.code(400).send({ error: '不能取消自己的老板权限' });
    }
    if (target.role === 'admin' && role !== 'admin') {
      const admins = await prisma.user.count({ where: { role: 'admin' } });
      if (admins <= 1) return reply.code(400).send({ error: '至少要保留一位老板' });
    }
  }
  const user = await prisma.user.update({
    where: { id: target.id },
    data: {
      ...(role !== undefined ? { role } : {}),
      ...(title !== undefined ? { title: String(title) } : {}),
    },
    select: { id: true, name: true, role: true, title: true },
  });
  await prisma.operationLog.create({
    data: { userId: request.user.id, userName: request.user.name, action: 'update_user', detail: `调整 ${target.name}：角色 ${target.role}→${user.role}，职责「${user.title}」` },
  });
  return { user };
});

// ---------- 新增账号（仅 admin） ----------
app.post('/api/users', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
  const { name, role, title, password } = request.body ?? {};
  if (!name?.trim()) return reply.code(400).send({ error: '姓名必填' });
  if (!VALID_ROLES.includes(role)) return reply.code(400).send({ error: '角色无效' });
  const exists = await prisma.user.findFirst({ where: { name: name.trim() } });
  if (exists) return reply.code(400).send({ error: '该姓名已存在' });
  const pwd = password?.trim() || '123456a';
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      role,
      title: title?.trim() || '',
      passwordHash: await bcrypt.hash(pwd, 10),
    },
    select: { id: true, name: true, role: true, title: true },
  });
  await prisma.operationLog.create({
    data: { userId: request.user.id, userName: request.user.name, action: 'create_user', detail: `新增账号 ${user.name}（${role}）` },
  });
  return { user, initialPassword: pwd };
});

// ---------- 重置密码（仅 admin） ----------
app.post('/api/users/:id/password', { preHandler: [app.requireRole(['admin'])] }, async (request, reply) => {
  const { password } = request.body ?? {};
  if (!password?.trim() || password.trim().length < 6) {
    return reply.code(400).send({ error: '密码至少 6 位' });
  }
  const target = await prisma.user.findUnique({ where: { id: request.params.id } });
  if (!target) return reply.code(404).send({ error: '用户不存在' });
  await prisma.user.update({
    where: { id: target.id },
    data: { passwordHash: await bcrypt.hash(password.trim(), 10) },
  });
  await prisma.operationLog.create({
    data: { userId: request.user.id, userName: request.user.name, action: 'reset_password', detail: `重置 ${target.name} 的密码` },
  });
  return { ok: true };
});

// ---------- 站内通知 ----------
// 我的通知列表（最新 50 条 + 未读数）
app.get('/api/notifications', { preHandler: [app.authenticate] }, async (request) => {
  const [notifications, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({ where: { userId: request.user.id, read: false } }),
  ]);
  return { notifications, unread };
});

// 单条已读
app.post('/api/notifications/:id/read', { preHandler: [app.authenticate] }, async (request) => {
  await prisma.notification.updateMany({
    where: { id: request.params.id, userId: request.user.id },
    data: { read: true },
  });
  return { ok: true };
});

// 全部已读
app.post('/api/notifications/read-all', { preHandler: [app.authenticate] }, async (request) => {
  await prisma.notification.updateMany({
    where: { userId: request.user.id, read: false },
    data: { read: true },
  });
  return { ok: true };
});

// ---------- 业务路由 ----------
await app.register(orderRoutes);
await app.register(aiRoutes);
await app.register(costRoutes);
await app.register(vendorRoutes);
await app.register(customerRoutes);

const start = async () => {
  try {
    await app.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`展吉MES后端已启动: http://localhost:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
