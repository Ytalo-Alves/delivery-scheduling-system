import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { User } from '../../domain.js';
import { MemoryRepositories } from '../../repositories/memory.js';
import { NoopMailer } from '../../services/mailer.js';
import { hashPassword } from '../../services/password.js';
import { buildApp } from '../../app.js';

const jwtSecret = 'test-secret-with-at-least-32-characters';

function baseSchedule() {
  return {
    supplier_name: 'Fornecedor Alpha',
    order_number: 'PED-1001',
    cargo_type: 'Alimentos secos',
    load_type: 'PALETIZADA',
    requested_date: '2026-05-10',
    requested_time: '09:30',
    quantity_volumes: 80,
    quantity_items: 240,
    invoice_file_url: 'invoice://nf-1001.pdf',
    observations: 'Entrega no primeiro portao'
  };
}

async function makeUsers(): Promise<User[]> {
  const timestamp = new Date().toISOString();
  const passwordHash = await hashPassword('Password@123');

  return [
    {
      id: 'admin-id',
      name: 'Admin',
      email: 'admin@test.com',
      password_hash: passwordHash,
      role: 'ADMIN',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    },
    {
      id: 'operator-id',
      name: 'Operador',
      email: 'operator@test.com',
      password_hash: passwordHash,
      role: 'USER',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    },
    {
      id: 'client-id',
      name: 'Cliente',
      email: 'client@test.com',
      password_hash: passwordHash,
      role: 'CLIENT',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    },
    {
      id: 'other-client-id',
      name: 'Outro Cliente',
      email: 'other@test.com',
      password_hash: passwordHash,
      role: 'CLIENT',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    }
  ];
}

async function createTestApp() {
  const repositories = new MemoryRepositories({ users: await makeUsers() });
  const app = await buildApp({
    repositories,
    jwtSecret,
    jwtExpiresIn: '1h',
    mailer: new NoopMailer()
  });
  await app.ready();
  const api = request(app.server);

  async function login(email: string) {
    const response = await api
      .post('/auth/login')
      .send({ email, password: 'Password@123' })
      .expect(200);
    return response.body.token as string;
  }

  return { app, api, repositories, login };
}

describe('API - Sistema de Agendamento de Entregas', () => {
  let app: FastifyInstance | null = null;

  beforeEach(() => {
    app = null;
  });

  afterEach(async () => {
    if (app) await app.close();
  });

  it('realiza login valido e nunca retorna password_hash', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    const response = await ctx.api
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'Password@123' })
      .expect(200);

    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user.email).toBe('admin@test.com');
    expect(response.body.user.password_hash).toBeUndefined();
  });

  it('bloqueia login invalido', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    await ctx.api
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'senha-incorreta' })
      .expect(401);
  });

  it('permite criacao de usuario por ADMIN', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const token = await ctx.login('admin@test.com');

    const response = await ctx.api
      .post('/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Cliente Novo',
        email: 'novo@test.com',
        password: 'Password@123',
        role: 'CLIENT'
      })
      .expect(200);

    expect(response.body.email).toBe('novo@test.com');
    expect(response.body.password_hash).toBeUndefined();
  });

  it('bloqueia criacao de usuario por perfil nao admin', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const token = await ctx.login('operator@test.com');

    await ctx.api
      .post('/users')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bloqueado',
        email: 'bloqueado@test.com',
        password: 'Password@123',
        role: 'CLIENT'
      })
      .expect(403);
  });

  it('permite reativar usuario desativado por ADMIN', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const token = await ctx.login('admin@test.com');

    const inactive = await ctx.api
      .patch('/users/client-id/deactivate')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(inactive.body.is_active).toBe(false);

    await ctx.api
      .post('/auth/login')
      .send({ email: 'client@test.com', password: 'Password@123' })
      .expect(401);

    const active = await ctx.api
      .patch('/users/client-id/activate')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(active.body.is_active).toBe(true);

    await ctx.api
      .post('/auth/login')
      .send({ email: 'client@test.com', password: 'Password@123' })
      .expect(200);
  });

  it('permite criacao de agendamento por CLIENT', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const token = await ctx.login('client@test.com');

    const response = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${token}`)
      .send(baseSchedule())
      .expect(200);

    expect(response.body.status).toBe('PENDING');
    expect(response.body.client_id).toBe('client-id');
  });

  it('permite criacao de agendamento pela operacao interna', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const operatorToken = await ctx.login('operator@test.com');

    const response = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-OPERACAO' })
      .expect(200);

    expect(response.body.status).toBe('PENDING');
    expect(response.body.client_id).toBe('operator-id');
  });

  it('garante que CLIENT visualize apenas seus proprios agendamentos', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const otherToken = await ctx.login('other@test.com');

    await ctx.api.post('/schedules').set('Authorization', `Bearer ${clientToken}`).send(baseSchedule());
    await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-2002' });

    const response = await ctx.api
      .get('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].client_id).toBe('client-id');
  });

  it('aprova agendamento, registra historico e notifica cliente', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const operatorToken = await ctx.login('operator@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send(baseSchedule());

    const response = await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ notes: 'Doca 2' })
      .expect(200);

    expect(response.body.status).toBe('APPROVED');
    const notifications = await ctx.repositories.notifications.list();
    const histories = await ctx.repositories.histories.listBySchedule(created.body.id);
    expect(notifications).toHaveLength(1);
    expect(histories.map((item) => item.action)).toEqual(['CREATE', 'APPROVE']);
  });

  it('recusa, cancela e remarca agendamentos com validacao de motivo/data', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const operatorToken = await ctx.login('operator@test.com');

    const first = await ctx.api.post('/schedules').set('Authorization', `Bearer ${clientToken}`).send(baseSchedule());
    const second = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-1002' });
    const third = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-1003' });

    await ctx.api
      .patch(`/schedules/${first.body.id}/reject`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ reason: 'Janela indisponivel' })
      .expect(200);

    await ctx.api
      .patch(`/schedules/${second.body.id}/cancel`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ reason: 'Pedido cancelado pelo cliente' })
      .expect(200);

    const rescheduled = await ctx.api
      .patch(`/schedules/${third.body.id}/reschedule`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ requested_date: '2026-05-12', requested_time: '15:00' })
      .expect(200);

    expect(rescheduled.body.status).toBe('RESCHEDULED');
    expect(rescheduled.body.rescheduled_from_date).toBe('2026-05-10');
  });

  it('valida campos obrigatorios e controla permissoes de relatorio', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');

    await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ supplier_name: 'Fornecedor' })
      .expect(400);

    await ctx.api
      .get('/reports/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);
  });

  it('gera relatorios e exportacao CSV', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    await ctx.api.post('/schedules').set('Authorization', `Bearer ${clientToken}`).send(baseSchedule());

    const report = await ctx.api
      .get('/reports/schedules')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(report.body.totals.total).toBe(1);
    expect(report.body.totals.quantity_volumes).toBe(80);

    const csv = await ctx.api
      .get('/reports/schedules/export')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(csv.text).toContain('supplier_name');
    expect(csv.text).toContain('Fornecedor Alpha');
  });

  it('envia notificacao manual por ADMIN/USER', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const created = await ctx.api.post('/schedules').set('Authorization', `Bearer ${clientToken}`).send(baseSchedule());

    const response = await ctx.api
      .post(`/notifications/schedules/${created.body.id}/send`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ subject: 'Conferencia', message: 'Favor confirmar documentacao.' })
      .expect(200);

    expect(response.body.status).toBe('SENT');
    expect(response.body.type).toBe('MANUAL');
  });
});
