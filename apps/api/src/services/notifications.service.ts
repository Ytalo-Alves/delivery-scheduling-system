import type { AuthUser, NotificationType, Schedule } from '../domain.js';
import { nowIso } from '../domain.js';
import { AppError } from '../errors.js';
import type { NotificationFilters, Repositories } from '../repositories/index.js';
import type { Mailer } from '../infra/mailer.js';

function statusSubject(type: NotificationType, orderNumber: string) {
  const subjects: Record<NotificationType, string> = {
    APPROVAL: `Agendamento aprovado - pedido ${orderNumber}`,
    REJECTION: `Agendamento recusado - pedido ${orderNumber}`,
    CANCELLATION: `Agendamento cancelado - pedido ${orderNumber}`,
    RESCHEDULE: `Agendamento remarcado - pedido ${orderNumber}`,
    NO_SHOW: `No-show registrado - pedido ${orderNumber}`,
    MANUAL: `Atualizacao do agendamento - pedido ${orderNumber}`
  };
  return subjects[type];
}

function statusMessage(type: NotificationType, schedule: Schedule, notes?: string) {
  const base = [
    `Fornecedor: ${schedule.supplier_name}`,
    `Pedido: ${schedule.order_number}`,
    `Data: ${schedule.requested_date}`,
    `Horario: ${schedule.requested_time}`,
    `Status: ${schedule.status}`
  ];

  if (schedule.rejection_reason) base.push(`Motivo da recusa: ${schedule.rejection_reason}`);
  if (schedule.cancellation_reason) base.push(`Motivo do cancelamento: ${schedule.cancellation_reason}`);
  if (notes) base.push(`Observacoes: ${notes}`);

  const intro: Record<NotificationType, string> = {
    APPROVAL: 'Seu agendamento foi aprovado.',
    REJECTION: 'Seu agendamento foi recusado.',
    CANCELLATION: 'Seu agendamento foi cancelado.',
    RESCHEDULE: 'Seu agendamento foi remarcado.',
    NO_SHOW: 'Foi registrado no-show para este agendamento.',
    MANUAL: 'Ha uma atualizacao sobre seu agendamento.'
  };

  return [intro[type], '', ...base].join('\n');
}

export class NotificationsService {
  constructor(
    private readonly repositories: Repositories,
    private readonly mailer: Mailer
  ) {}

  async sendScheduleNotification(
    schedule: Schedule,
    type: NotificationType,
    custom?: { subject?: string; message?: string; notes?: string }
  ) {
    const client = await this.repositories.users.findById(schedule.client_id);
    if (!client || !client.is_active) {
      throw new AppError(404, 'Cliente do agendamento nao encontrado', 'CLIENT_NOT_FOUND');
    }

    const subject = custom?.subject ?? statusSubject(type, schedule.order_number);
    const message = custom?.message ?? statusMessage(type, schedule, custom?.notes);
    let status: 'SENT' | 'FAILED' = 'SENT';
    let sentAt: string | null = nowIso();

    try {
      await this.mailer.send({ to: client.email, subject, message });
    } catch {
      status = 'FAILED';
      sentAt = null;
    }

    return this.repositories.notifications.create({
      schedule_id: schedule.id,
      client_id: schedule.client_id,
      type,
      email: client.email,
      subject,
      message,
      sent_at: sentAt,
      status
    });
  }

  async sendManual(actor: AuthUser, scheduleId: string, input: { subject?: string; message?: string }) {
    if (actor.role === 'CLIENT') {
      throw new AppError(403, 'Cliente nao pode enviar notificacoes manuais', 'FORBIDDEN');
    }
    const schedule = await this.repositories.schedules.findById(scheduleId);
    if (!schedule) throw new AppError(404, 'Agendamento nao encontrado', 'SCHEDULE_NOT_FOUND');
    return this.sendScheduleNotification(schedule, 'MANUAL', input);
  }

  async list(actor: AuthUser, filters?: NotificationFilters) {
    const safeFilters =
      actor.role === 'CLIENT'
        ? { ...filters, client_id: actor.id }
        : filters;

    return this.repositories.notifications.list(safeFilters);
  }
}
