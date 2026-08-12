import { describe, expect, it } from 'vitest';
import type { AuthUser, NotificationType, Schedule, User } from '../domain.js';
import { MemoryRepositories } from '../repositories/memory.js';
import { hashPassword } from '../security/password.js';
import { SchedulesService } from './schedules.service.js';
import type { NotificationsService } from './notifications.service.js';

const admin: AuthUser = {
  id: 'admin-id',
  name: 'Admin',
  email: 'admin@test.com',
  role: 'ADMIN'
};

const operator: AuthUser = {
  id: 'operator-id',
  name: 'Operador',
  email: 'operator@test.com',
  role: 'USER'
};

const client: AuthUser = {
  id: 'client-id',
  name: 'Cliente',
  email: 'client@test.com',
  role: 'CLIENT'
};

async function user(overrides: Partial<User> = {}): Promise<User> {
  const timestamp = new Date().toISOString();
  return {
    id: 'client-id',
    name: 'Cliente',
    email: 'client@test.com',
    password_hash: await hashPassword('Password@123'),
    role: 'CLIENT',
    is_active: true,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides
  };
}

function schedule(overrides: Partial<Schedule> = {}): Schedule {
  const timestamp = new Date().toISOString();
  return {
    id: 'schedule-id',
    supplier_name: 'Fornecedor',
    order_number: 'PED-1001',
    cargo_type: 'Alimentos',
    load_type: 'PALETIZADA',
    requested_date: '2026-05-10',
    requested_time: '09:00',
    quantity_volumes: 10,
    quantity_items: 20,
    invoice_file_url: 'invoice://nf.pdf',
    status: 'PENDING',
    rejection_reason: null,
    cancellation_reason: null,
    rescheduled_from_date: null,
    rescheduled_from_time: null,
    dock: null,
    vehicle_plate: null,
    driver_name: null,
    gate_notes: null,
    driver_id: null,
    checked_in_at: null,
    receiving_started_at: null,
    completed_at: null,
    client_id: 'client-id',
    approved_by: null,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides
  };
}

function scheduleInput() {
  return {
    supplier_name: 'Fornecedor',
    order_number: 'PED-1001',
    cargo_type: 'Alimentos',
    load_type: 'PALETIZADA' as const,
    requested_date: '2026-05-10',
    requested_time: '09:00',
    quantity_volumes: 10,
    quantity_items: 20,
    invoice_file_url: 'invoice://nf.pdf',
    observations: 'Observacao de teste'
  };
}

function notificationsMock() {
  const sent: { schedule: Schedule; type: NotificationType }[] = [];
  return {
    sent,
    service: {
      async sendScheduleNotification(schedule: Schedule, type: NotificationType) {
        sent.push({ schedule, type });
        return {} as never;
      }
    } as unknown as NotificationsService
  };
}

async function serviceWith(schedules: Schedule[] = []) {
  const repositories = new MemoryRepositories({
    users: [await user(), await user({ id: 'operator-id', role: 'USER', email: 'operator@test.com' })],
    schedules
  });
  const notifications = notificationsMock();
  return {
    repositories,
    notifications,
    service: new SchedulesService(repositories, notifications.service)
  };
}

describe('SchedulesService', () => {
  // Testa o caso de uso de criacao de agendamento com historico inicial.
  it('cria agendamento para o ator autenticado e registra historico', async () => {
    const { repositories, service } = await serviceWith();

    const created = await service.create(client, scheduleInput());
    const histories = await repositories.histories.listBySchedule(created.id);

    expect(created.status).toBe('PENDING');
    expect(created.client_id).toBe('client-id');
    expect(histories.map((item) => item.action)).toEqual(['CREATE']);
  });

  // Testa o caso de uso de listagem com escopo automatico para cliente.
  it('lista agendamentos respeitando escopo do cliente', async () => {
    const { service } = await serviceWith([
      schedule({ id: 'own', client_id: 'client-id' }),
      schedule({ id: 'other', client_id: 'other-client-id' })
    ]);

    const result = await service.list(client);

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('own');
  });

  // Testa o caso de uso de detalhe com historico para admin e bloqueio para outro cliente.
  it('busca agendamento por id com historico apenas para operacao', async () => {
    const { service } = await serviceWith([schedule()]);

    const operationalView = await service.findById(admin, 'schedule-id');

    expect(operationalView.histories).toEqual([]);
    await expect(service.findById({ ...client, id: 'other-client-id' }, 'schedule-id')).rejects.toMatchObject({
      code: 'FORBIDDEN'
    });
    await expect(service.findById(operator, 'missing-id')).rejects.toMatchObject({
      code: 'SCHEDULE_NOT_FOUND'
    });
  });

  // Testa o caso de uso de aprovacao com notificacao e historico.
  it('aprova agendamento pendente ou remarcado', async () => {
    const { notifications, repositories, service } = await serviceWith([schedule()]);

    const approved = await service.approve(admin, 'schedule-id', 'Aprovado');
    const histories = await repositories.histories.listBySchedule('schedule-id');

    expect(approved.status).toBe('APPROVED');
    expect(approved.approved_by).toBe('admin-id');
    expect(histories.map((item) => item.action)).toEqual(['APPROVE']);
    expect(notifications.sent[0].type).toBe('APPROVAL');
  });

  // Testa o caso de uso de check-in com upsert de motorista e placa normalizada.
  it('registra chegada pela portaria', async () => {
    const { repositories, service } = await serviceWith([schedule({ status: 'APPROVED' })]);

    const checkedIn = await service.checkIn(admin, 'schedule-id', {
      vehicle_plate: 'abc1234',
      driver_name: 'Motorista',
      driver_document: 'DOC-1',
      dock: 'Doca 01',
      notes: 'Entrada'
    });
    const histories = await repositories.histories.listBySchedule('schedule-id');

    expect(checkedIn.status).toBe('CHECKED_IN');
    expect(checkedIn.vehicle_plate).toBe('ABC1234');
    expect(checkedIn.driver_id).toEqual(expect.any(String));
    expect(histories.map((item) => item.action)).toEqual(['CHECK_IN']);
  });

  // Testa o caso de uso de inicio de recebimento somente para veiculo em portaria.
  it('inicia recebimento de veiculo em portaria', async () => {
    const { service } = await serviceWith([schedule({ status: 'CHECKED_IN' })]);

    const receiving = await service.startReceiving(operator, 'schedule-id', { dock: 'Doca 01' });

    expect(receiving.status).toBe('RECEIVING');
    expect(receiving.receiving_started_at).toEqual(expect.any(String));
  });

  // Testa a restricao do Operador para permitir somente o inicio de recebimento.
  it('bloqueia Operador em acoes administrativas de agendamento', async () => {
    const { service } = await serviceWith([
      schedule({ id: 'create-base-id' }),
      schedule({ id: 'approve-id' }),
      schedule({ id: 'check-in-id', status: 'APPROVED' }),
      schedule({ id: 'complete-id', status: 'RECEIVING' }),
      schedule({ id: 'reject-id' }),
      schedule({ id: 'cancel-id' }),
      schedule({ id: 'reschedule-id' }),
      schedule({ id: 'no-show-id', status: 'APPROVED', requested_date: '2000-01-01' }),
      schedule({ id: 'update-id' })
    ]);

    await expect(service.create(operator, scheduleInput())).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.approve(operator, 'approve-id')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      service.checkIn(operator, 'check-in-id', {
        vehicle_plate: 'ABC1234',
        driver_name: 'Motorista',
        driver_document: 'DOC-1'
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.complete(operator, 'complete-id')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.reject(operator, 'reject-id', 'Sem janela')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.cancel(operator, 'cancel-id', 'Cancelado')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      service.reschedule(operator, 'reschedule-id', {
        requested_date: '2026-05-12',
        requested_time: '10:00'
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.noShow(operator, 'no-show-id')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.update(operator, 'update-id', { cargo_type: 'Bloqueado' })).rejects.toMatchObject({
      code: 'FORBIDDEN'
    });
  });

  // Testa o caso de uso de conclusao de recebimento com notificacao manual.
  it('conclui recebimento iniciado', async () => {
    const { notifications, service } = await serviceWith([schedule({ status: 'RECEIVING' })]);

    const completed = await service.complete(admin, 'schedule-id', 'Liberado');

    expect(completed.status).toBe('COMPLETED');
    expect(completed.completed_at).toEqual(expect.any(String));
    expect(notifications.sent[0].type).toBe('MANUAL');
  });

  // Testa os casos de uso de rejeicao, cancelamento e remarcacao.
  it('rejeita, cancela e remarca agendamentos mutaveis', async () => {
    const { notifications, service } = await serviceWith([
      schedule({ id: 'reject-id' }),
      schedule({ id: 'cancel-id' }),
      schedule({ id: 'reschedule-id' })
    ]);

    const rejected = await service.reject(admin, 'reject-id', 'Sem janela');
    const canceled = await service.cancel(admin, 'cancel-id', 'Pedido cancelado');
    const rescheduled = await service.reschedule(admin, 'reschedule-id', {
      requested_date: '2026-05-12',
      requested_time: '10:00',
      notes: 'Nova janela'
    });

    expect(rejected.status).toBe('REJECTED');
    expect(canceled.status).toBe('CANCELED');
    expect(rescheduled.status).toBe('RESCHEDULED');
    expect(rescheduled.rescheduled_from_date).toBe('2026-05-10');
    expect(notifications.sent.map((item) => item.type)).toEqual(['REJECTION', 'CANCELLATION', 'RESCHEDULE']);
  });

  // Testa o caso de uso de no-show para agenda aprovada, vencida e sem movimentacao.
  it('registra no-show quando agendamento esta elegivel', async () => {
    const { notifications, service } = await serviceWith([
      schedule({ status: 'APPROVED', requested_date: '2000-01-01' })
    ]);

    const noShow = await service.noShow(admin, 'schedule-id', 'Nao compareceu');

    expect(noShow.status).toBe('NO_SHOW');
    expect(notifications.sent[0].type).toBe('NO_SHOW');
  });

  // Testa o caso de uso de bloqueio de no-show quando nao atende as regras de elegibilidade.
  it('bloqueia no-show sem aprovacao, em data futura ou com movimentacao', async () => {
    const { service } = await serviceWith([
      schedule({ id: 'pending-id', requested_date: '2000-01-01' }),
      schedule({ id: 'future-id', status: 'APPROVED', requested_date: '2999-01-01' }),
      schedule({ id: 'moved-id', status: 'APPROVED', requested_date: '2000-01-01', checked_in_at: new Date().toISOString() })
    ]);

    await expect(service.noShow(admin, 'pending-id')).rejects.toMatchObject({ code: 'INVALID_SCHEDULE_STATUS' });
    await expect(service.noShow(admin, 'future-id')).rejects.toMatchObject({ code: 'NO_SHOW_NOT_AVAILABLE' });
    await expect(service.noShow(admin, 'moved-id')).rejects.toMatchObject({ code: 'NO_SHOW_HAS_GATE_MOVEMENT' });
  });

  // Testa o caso de uso de atualizacao generica somente por administrador.
  it('atualiza campos do agendamento quando ator pode gerenciar', async () => {
    const { service } = await serviceWith([schedule()]);

    const updated = await service.update(admin, 'schedule-id', { cargo_type: 'Congelados' });

    expect(updated.cargo_type).toBe('Congelados');
    await expect(service.update(client, 'schedule-id', { cargo_type: 'Bloqueado' })).rejects.toMatchObject({
      code: 'FORBIDDEN'
    });
  });
});
