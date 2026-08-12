import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { User } from '../domain.js';
import { MemoryRepositories } from '../repositories/memory.js';
import { NoopMailer } from '../infra/mailer.js';
import { hashPassword } from '../security/password.js';
import { buildApp } from '../app.js';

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

  // Testa autenticacao bem-sucedida e garante que dados sensiveis nao saem na resposta.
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

  // Testa a rejeicao de credenciais invalidas no endpoint de login.
  it('bloqueia login invalido', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    await ctx.api
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'senha-incorreta' })
      .expect(401);
  });

  // Testa protecao contra brute force no login depois de tentativas repetidas com credenciais invalidas.
  it('limita tentativas repetidas de login invalido', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await ctx.api
        .post('/auth/login')
        .send({ email: 'admin@test.com', password: 'senha-incorreta' })
        .expect(401);
    }

    await ctx.api
      .post('/auth/login')
      .send({ email: 'admin@test.com', password: 'senha-incorreta' })
      .expect(429);
  });

  // Testa que uma origem desconhecida nao recebe permissao de CORS mesmo quando a API nao esta em production.
  it('bloqueia origem CORS desconhecida por padrao', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    const response = await ctx.api
      .get('/health')
      .set('Origin', 'https://evil.example')
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  // Testa que erros de validacao em production nao devolvem detalhes do schema para reconhecimento da API.
  it('omite detalhes de validacao quando a API roda em production', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const ctx = await createTestApp();
    app = ctx.app;

    try {
      const response = await ctx.api
        .post('/auth/login')
        .send({ email: 'email-invalido', password: '' })
        .expect(400);

      expect(response.body).toEqual({
        message: 'Dados invalidos',
        code: 'VALIDATION_ERROR'
      });
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
    }
  });

  // Testa a rota publica usada por deploys e monitores para validar que a API esta saudavel.
  it('responde healthcheck sem autenticacao', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    const response = await ctx.api.get('/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'sistema-agendamento-entregas-api'
    });
  });

  // Testa que endpoints privados nao aceitam chamadas anonimas sem Authorization Bearer.
  it('bloqueia rotas protegidas sem token JWT', async () => {
    const ctx = await createTestApp();
    app = ctx.app;

    await ctx.api.get('/schedules').expect(401);
    await ctx.api.get('/dashboard').expect(401);
  });

  // Testa a criacao administrativa de usuario e a sanitizacao do password_hash.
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

  // Testa que operador nao pode cadastrar novos usuarios, mesmo autenticado.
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

  // Testa leitura administrativa, acesso ao proprio perfil e atualizacao de cadastro por ADMIN.
  it('lista, consulta e atualiza usuario com permissoes corretas', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const adminToken = await ctx.login('admin@test.com');
    const clientToken = await ctx.login('client@test.com');

    const list = await ctx.api
      .get('/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(list.body).toHaveLength(4);
    expect(list.body[0].password_hash).toBeUndefined();

    const ownProfile = await ctx.api
      .get('/users/client-id')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);

    expect(ownProfile.body.email).toBe('client@test.com');

    await ctx.api
      .get('/users/admin-id')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);

    const updated = await ctx.api
      .put('/users/client-id')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cliente Atualizado' })
      .expect(200);

    expect(updated.body.name).toBe('Cliente Atualizado');
  });

  // Testa o ciclo de desativacao/ativacao e o bloqueio de login enquanto o usuario esta inativo.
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

  // Testa criacao de solicitacao pelo cliente e associacao automatica ao usuario autenticado.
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

  // Testa que a API rejeita URLs externas ou scripts como nota fiscal armazenada no agendamento.
  it('bloqueia invoice_file_url que nao usa o esquema interno permitido', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const token = await ctx.login('client@test.com');

    await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...baseSchedule(), invoice_file_url: 'javascript:alert(1)' })
      .expect(400);
  });

  // Testa que operador nao pode criar agendamento interno, pois seu acesso operacional fica restrito a portaria, agenda e TV.
  it('bloqueia criacao de agendamento por Operador', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const operatorToken = await ctx.login('operator@test.com');

    await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-OPERACAO' })
      .expect(403);
  });

  // Testa isolamento multi-cliente na listagem de agendamentos.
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

  // Testa isolamento multi-cliente tambem na rota de detalhe por id.
  it('bloqueia CLIENT de acessar detalhes de agendamento de outro cliente', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const otherToken = await ctx.login('other@test.com');

    const otherSchedule = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-CLIENTE-TERCEIRO' });

    await ctx.api
      .get(`/schedules/${otherSchedule.body.id}`)
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(403);
  });

  // Testa aprovacao operacional, criacao de historico e envio de notificacao ao cliente.
  it('aprova agendamento, registra historico e notifica cliente', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send(baseSchedule());

    const response = await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Doca 2' })
      .expect(200);

    expect(response.body.status).toBe('APPROVED');
    const notifications = await ctx.repositories.notifications.list();
    const histories = await ctx.repositories.histories.listBySchedule(created.body.id);
    expect(notifications).toHaveLength(1);
    expect(histories.map((item) => item.action)).toEqual(['CREATE', 'APPROVE']);
  });

  // Testa check-in, inicio de recebimento, conclusao e reaproveitamento do cadastro do motorista.
  it('executa fluxo completo da portaria com motorista, doca e consulta de driver', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');
    const operatorToken = await ctx.login('operator@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2026-05-11', requested_time: '11:00' });

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const checkedIn = await ctx.api
      .patch(`/schedules/${created.body.id}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicle_plate: 'abc1234',
        driver_name: 'Motorista Teste',
        driver_document: 'DOC-123',
        driver_phone: '11999999999',
        dock: 'Doca 03',
        notes: 'Entrada sem divergencia'
      })
      .expect(200);

    expect(checkedIn.body.status).toBe('CHECKED_IN');
    expect(checkedIn.body.vehicle_plate).toBe('ABC1234');
    expect(checkedIn.body.driver_id).toEqual(expect.any(String));

    const driver = await ctx.api
      .get('/drivers?document=DOC-123')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(driver.body.name).toBe('Motorista Teste');
    expect(driver.body.document).toBeUndefined();
    expect(driver.body.phone).toBeUndefined();
    expect(driver.body.photo_url).toBeUndefined();

    const receiving = await ctx.api
      .patch(`/schedules/${created.body.id}/start-receiving`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ dock: 'Doca 03', notes: 'Recebimento iniciado' })
      .expect(200);

    expect(receiving.body.status).toBe('RECEIVING');
    expect(receiving.body.receiving_started_at).toEqual(expect.any(String));

    const completed = await ctx.api
      .patch(`/schedules/${created.body.id}/complete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Carga liberada' })
      .expect(200);

    expect(completed.body.status).toBe('COMPLETED');
    expect(completed.body.completed_at).toEqual(expect.any(String));

    const histories = await ctx.repositories.histories.listBySchedule(created.body.id);
    expect(histories.map((item) => item.action)).toEqual([
      'CREATE',
      'APPROVE',
      'CHECK_IN',
      'START_RECEIVING',
      'COMPLETE'
    ]);
  });

  // Testa que o Operador visualiza agendas e TV, mas so pode executar a liberacao para doca via inicio de recebimento.
  it('restringe Operador a leitura operacional e inicio de recebimento', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');
    const operatorToken = await ctx.login('operator@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2026-05-15', requested_time: '10:00' });

    await ctx.api
      .get('/schedules')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);

    await ctx.api
      .get('/dashboard')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({})
      .expect(403);

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/check-in`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        vehicle_plate: 'ABC1234',
        driver_name: 'Motorista Operador',
        driver_document: 'DOC-OPERADOR',
        dock: 'Doca 01'
      })
      .expect(403);

    await ctx.api
      .patch(`/schedules/${created.body.id}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicle_plate: 'ABC1234',
        driver_name: 'Motorista Operador',
        driver_document: 'DOC-OPERADOR',
        dock: 'Doca 01'
      })
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/start-receiving`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ dock: 'Doca 01', notes: 'Liberado para doca pelo operador.' })
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/complete`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({})
      .expect(403);

    await ctx.api
      .get('/reports/schedules')
      .set('Authorization', `Bearer ${operatorToken}`)
      .expect(403);

    await ctx.api
      .post(`/notifications/schedules/${created.body.id}/send`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ subject: 'Operador', message: 'Tentativa bloqueada.' })
      .expect(403);
  });

  // Testa no-show para agenda vencida, aprovada e sem nenhum registro de portaria.
  it('registra no-show para agendamento aprovado sem movimentacao de portaria', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2000-01-10' });

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const response = await ctx.api
      .patch(`/schedules/${created.body.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ notes: 'Fornecedor nao compareceu na janela confirmada.' })
      .expect(200);

    expect(response.body.status).toBe('NO_SHOW');

    const notifications = await ctx.repositories.notifications.list();
    const histories = await ctx.repositories.histories.listBySchedule(created.body.id);

    const noShowNotification = notifications.find((item) => item.type === 'NO_SHOW');
    expect(noShowNotification).toBeDefined();
    expect(noShowNotification?.message).toContain('notificacao/multa');
    expect(histories.map((item) => item.action)).toEqual(['CREATE', 'APPROVE', 'NO_SHOW']);
    expect(histories.at(-1)?.notes).toContain('Fornecedor nao compareceu');
  });

  // Testa as regras negativas do no-show: precisa estar aprovado, vencido e sem movimentacao.
  it('bloqueia no-show quando a agenda nao esta elegivel', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const pending = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2000-01-11', order_number: 'PED-NOSHOW-PENDING' });

    await ctx.api
      .patch(`/schedules/${pending.body.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(400);

    const future = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2999-01-11', order_number: 'PED-NOSHOW-FUTURE' });

    await ctx.api
      .patch(`/schedules/${future.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await ctx.api
      .patch(`/schedules/${future.body.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(400);

    const moved = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2000-01-12', order_number: 'PED-NOSHOW-MOVED' });

    await ctx.api
      .patch(`/schedules/${moved.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await ctx.api
      .patch(`/schedules/${moved.body.id}/check-in`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        vehicle_plate: 'ABC1234',
        driver_name: 'Motorista Teste',
        driver_document: 'DOC-MOVED',
        dock: 'Doca 01'
      })
      .expect(200);

    await ctx.api
      .patch(`/schedules/${moved.body.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(400);
  });

  // Testa que cliente nao pode registrar no-show, mesmo sendo dono do agendamento.
  it('bloqueia no-show para CLIENT', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2000-01-13', order_number: 'PED-NOSHOW-CLIENT' });

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/no-show`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({})
      .expect(403);
  });

  // Testa mudancas administrativas de status com motivo e preservacao da data anterior na remarcacao.
  it('recusa, cancela e remarca agendamentos com validacao de motivo/data', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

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
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Janela indisponivel' })
      .expect(200);

    await ctx.api
      .patch(`/schedules/${second.body.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Pedido cancelado pelo cliente' })
      .expect(200);

    const rescheduled = await ctx.api
      .patch(`/schedules/${third.body.id}/reschedule`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ requested_date: '2026-05-12', requested_time: '15:00' })
      .expect(200);

    expect(rescheduled.body.status).toBe('RESCHEDULED');
    expect(rescheduled.body.rescheduled_from_date).toBe('2026-05-10');
  });

  // Testa validacao de payload obrigatorio e bloqueio de relatorios para perfil CLIENT.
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

  // Testa consolidacao basica dos relatorios e conteudo do CSV exportado.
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

  // Testa que agendas NO_SHOW entram nos indicadores operacionais e na distribuicao mensal.
  it('inclui no-show nos relatorios e no dashboard', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const created = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ ...baseSchedule(), requested_date: '2000-01-14', order_number: 'PED-NOSHOW-REPORT' });

    await ctx.api
      .patch(`/schedules/${created.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    await ctx.api
      .patch(`/schedules/${created.body.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);

    const report = await ctx.api
      .get('/reports/schedules')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(report.body.totals.no_show).toBe(1);

    const dashboard = await ctx.api
      .get('/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(dashboard.body.totals.no_show).toBe(1);
  });

  // Testa disparo manual de notificacao por administrador.
  it('envia notificacao manual por ADMIN', async () => {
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

  // Testa que CLIENT visualiza somente suas notificacoes, mesmo quando filtra por outro client_id.
  it('lista notificacoes respeitando o escopo do cliente autenticado', async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    const clientToken = await ctx.login('client@test.com');
    const otherToken = await ctx.login('other@test.com');
    const adminToken = await ctx.login('admin@test.com');

    const first = await ctx.api.post('/schedules').set('Authorization', `Bearer ${clientToken}`).send(baseSchedule());
    const second = await ctx.api
      .post('/schedules')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ ...baseSchedule(), order_number: 'PED-NOTIF-OTHER' });

    await ctx.api
      .post(`/notifications/schedules/${first.body.id}/send`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ subject: 'Cliente atual', message: 'Mensagem do cliente atual.' })
      .expect(200);

    await ctx.api
      .post(`/notifications/schedules/${second.body.id}/send`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ subject: 'Outro cliente', message: 'Mensagem de outro cliente.' })
      .expect(200);

    const response = await ctx.api
      .get('/notifications?client_id=other-client-id')
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);

    expect(response.body).toHaveLength(1);
    expect(response.body[0].client_id).toBe('client-id');
  });
});
