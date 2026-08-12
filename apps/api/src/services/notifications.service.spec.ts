import { describe, expect, it } from 'vitest';
import type { AuthUser, Schedule, User } from '../domain.js';
import { MemoryRepositories } from '../repositories/memory.js';
import { hashPassword } from '../security/password.js';
import type { Mailer } from '../infra/mailer.js';
import { NotificationsService } from './notifications.service.js';

const admin: AuthUser = {
  id: 'admin-id',
  name: 'Admin',
  email: 'admin@test.com',
  role: 'ADMIN'
};

const clientActor: AuthUser = {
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
    status: 'APPROVED',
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

function mailer(shouldFail = false): Mailer {
  return {
    async send() {
      if (shouldFail) throw new Error('mail failed');
    }
  };
}

describe('NotificationsService', () => {
  // Testa o caso de uso de envio de notificacao de status com persistencia SENT.
  it('envia notificacao de agendamento para cliente ativo', async () => {
    const repositories = new MemoryRepositories({
      users: [await user()],
      schedules: [schedule()]
    });
    const service = new NotificationsService(repositories, mailer());

    const notification = await service.sendScheduleNotification(schedule(), 'APPROVAL', { notes: 'Liberado' });

    expect(notification.status).toBe('SENT');
    expect(notification.type).toBe('APPROVAL');
    expect(notification.subject).toContain('PED-1001');
    expect(notification.message).toContain('Liberado');
  });

  // Testa o caso de uso de registro FAILED quando o provedor de email falha.
  it('registra falha quando mailer nao envia', async () => {
    const repositories = new MemoryRepositories({ users: [await user()] });
    const service = new NotificationsService(repositories, mailer(true));

    const notification = await service.sendScheduleNotification(schedule(), 'NO_SHOW');

    expect(notification.status).toBe('FAILED');
    expect(notification.sent_at).toBeNull();
  });

  // Testa o caso de uso de bloqueio quando o cliente do agendamento nao existe ou esta inativo.
  it('bloqueia envio quando cliente nao esta ativo', async () => {
    const repositories = new MemoryRepositories({ users: [await user({ is_active: false })] });
    const service = new NotificationsService(repositories, mailer());

    await expect(service.sendScheduleNotification(schedule(), 'APPROVAL')).rejects.toMatchObject({
      code: 'CLIENT_NOT_FOUND'
    });
  });

  // Testa o caso de uso de notificacao manual restrita a perfis operacionais.
  it('envia notificacao manual por admin e bloqueia client', async () => {
    const repositories = new MemoryRepositories({
      users: [await user()],
      schedules: [schedule()]
    });
    const service = new NotificationsService(repositories, mailer());

    const notification = await service.sendManual(admin, 'schedule-id', {
      subject: 'Conferencia',
      message: 'Favor revisar documentos.'
    });

    expect(notification.type).toBe('MANUAL');
    expect(notification.subject).toBe('Conferencia');
    await expect(service.sendManual(clientActor, 'schedule-id', {})).rejects.toMatchObject({
      code: 'FORBIDDEN'
    });
    await expect(service.sendManual(admin, 'missing-id', {})).rejects.toMatchObject({
      code: 'SCHEDULE_NOT_FOUND'
    });
  });

  // Testa o caso de uso de listagem filtrando automaticamente pelo cliente autenticado.
  it('lista notificacoes respeitando escopo de cliente', async () => {
    const repositories = new MemoryRepositories({
      users: [await user()],
      notifications: [
        {
          id: 'own-notification',
          schedule_id: 'schedule-id',
          client_id: 'client-id',
          type: 'MANUAL',
          email: 'client@test.com',
          subject: 'Propria',
          message: 'Mensagem',
          sent_at: new Date().toISOString(),
          status: 'SENT'
        },
        {
          id: 'other-notification',
          schedule_id: 'other-schedule-id',
          client_id: 'other-client-id',
          type: 'MANUAL',
          email: 'other@test.com',
          subject: 'Outra',
          message: 'Mensagem',
          sent_at: new Date().toISOString(),
          status: 'SENT'
        }
      ]
    });
    const service = new NotificationsService(repositories, mailer());

    const clientNotifications = await service.list(clientActor, { client_id: 'other-client-id' });
    const adminNotifications = await service.list(admin);

    expect(clientNotifications).toHaveLength(1);
    expect(clientNotifications[0].client_id).toBe('client-id');
    expect(adminNotifications).toHaveLength(2);
  });
});
