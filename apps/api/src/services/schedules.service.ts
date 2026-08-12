import type { AuthUser, Schedule, ScheduleFilters } from '../domain.js';
import { AppError } from '../errors.js';
import type { Repositories, UpdateScheduleRecord } from '../repositories/index.js';
import type { NotificationsService } from './notifications.service.js';

export type CreateScheduleInput = {
  supplier_name: string;
  order_number: string;
  cargo_type: string;
  load_type: 'PALETIZADA' | 'BATIDA';
  requested_date: string;
  requested_time: string;
  quantity_volumes: number;
  quantity_items: number;
  invoice_file_url: string;
  observations?: string;
};

function canManageSchedules(actor: AuthUser) {
  return actor.role === 'ADMIN';
}

function ensureManageAccess(actor: AuthUser) {
  if (!canManageSchedules(actor)) {
    throw new AppError(403, 'Perfil sem permissao para operar agendamentos', 'FORBIDDEN');
  }
}

function ensureReceivingAccess(actor: AuthUser) {
  if (actor.role !== 'ADMIN' && actor.role !== 'USER') {
    throw new AppError(403, 'Perfil sem permissao para iniciar recebimento', 'FORBIDDEN');
  }
}

function ensureMutable(schedule: Schedule) {
  if (schedule.status === 'CANCELED' || schedule.status === 'COMPLETED' || schedule.status === 'NO_SHOW') {
    throw new AppError(
      400,
      'Agendamento cancelado, concluido ou no-show nao pode ser alterado',
      'SCHEDULE_NOT_MUTABLE'
    );
  }
}

function ensureStatus(schedule: Schedule, allowed: Schedule['status'][], message: string) {
  if (!allowed.includes(schedule.status)) {
    throw new AppError(400, message, 'INVALID_SCHEDULE_STATUS');
  }
}

function todayInBusinessTimezone() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function ensureNoShowEligible(schedule: Schedule) {
  ensureStatus(schedule, ['APPROVED'], 'Somente agendamentos confirmados podem ser marcados como no-show');

  if (schedule.requested_date >= todayInBusinessTimezone()) {
    throw new AppError(
      400,
      'No-show so pode ser registrado no dia seguinte ao agendamento',
      'NO_SHOW_NOT_AVAILABLE'
    );
  }

  if (schedule.checked_in_at || schedule.receiving_started_at || schedule.completed_at) {
    throw new AppError(
      400,
      'Agendamentos com movimentacao de portaria nao podem ser marcados como no-show',
      'NO_SHOW_HAS_GATE_MOVEMENT'
    );
  }
}

export class SchedulesService {
  constructor(
    private readonly repositories: Repositories,
    private readonly notifications: NotificationsService
  ) {}

  async create(actor: AuthUser, input: CreateScheduleInput) {
    if (actor.role === 'USER') {
      throw new AppError(403, 'Operador nao pode criar agendamentos', 'FORBIDDEN');
    }

    const schedule = await this.repositories.schedules.create({
      supplier_name: input.supplier_name,
      order_number: input.order_number,
      cargo_type: input.cargo_type,
      load_type: input.load_type,
      requested_date: input.requested_date,
      requested_time: input.requested_time,
      quantity_volumes: input.quantity_volumes,
      quantity_items: input.quantity_items,
      invoice_file_url: input.invoice_file_url,
      client_id: actor.id
    });

    await this.repositories.histories.create({
      schedule_id: schedule.id,
      user_id: actor.id,
      action: 'CREATE',
      previous_data: null,
      new_data: schedule,
      notes: input.observations ?? (canManageSchedules(actor) ? 'Agendamento criado pela operacao interna' : null)
    });

    return schedule;
  }

  async list(actor: AuthUser, filters?: ScheduleFilters) {
    const safeFilters =
      actor.role === 'CLIENT'
        ? { ...filters, client_id: actor.id }
        : filters;

    return this.repositories.schedules.list(safeFilters);
  }

  async findById(actor: AuthUser, id: string) {
    const schedule = await this.repositories.schedules.findById(id);
    if (!schedule) throw new AppError(404, 'Agendamento nao encontrado', 'SCHEDULE_NOT_FOUND');
    if (actor.role === 'CLIENT' && schedule.client_id !== actor.id) {
      throw new AppError(403, 'Cliente nao pode acessar agendamento de outro cliente', 'FORBIDDEN');
    }

    const histories = canManageSchedules(actor)
      ? await this.repositories.histories.listBySchedule(id)
      : undefined;

    return { ...schedule, histories };
  }

  async approve(actor: AuthUser, id: string, notes?: string) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    ensureStatus(current, ['PENDING', 'RESCHEDULED'], 'Somente agendamentos pendentes ou remarcados podem ser confirmados');

    const updated = await this.updateWithHistory(actor, current, {
      status: 'APPROVED',
      approved_by: actor.id,
      rejection_reason: null,
      cancellation_reason: null
    }, 'APPROVE', notes);

    await this.notifications.sendScheduleNotification(updated, 'APPROVAL', { notes });
    return updated;
  }

  async checkIn(
    actor: AuthUser,
    id: string,
    input: {
      vehicle_plate: string;
      driver_name: string;
      driver_document: string;
      driver_phone?: string;
      driver_photo_url?: string;
      dock?: string;
      notes?: string;
    }
  ) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    ensureStatus(current, ['APPROVED'], 'Somente agendamentos confirmados podem entrar pela portaria');
    const driver = await this.repositories.drivers.upsert({
      name: input.driver_name,
      document: input.driver_document,
      phone: input.driver_phone ?? null,
      photo_url: input.driver_photo_url ?? null
    });

    return this.updateWithHistory(actor, current, {
      status: 'CHECKED_IN',
      vehicle_plate: input.vehicle_plate.toUpperCase(),
      driver_name: driver.name,
      driver_id: driver.id,
      dock: input.dock ?? current.dock,
      gate_notes: input.notes ?? current.gate_notes,
      checked_in_at: new Date().toISOString()
    }, 'CHECK_IN', input.notes ?? null);
  }

  async startReceiving(actor: AuthUser, id: string, input: { dock: string; notes?: string }) {
    ensureReceivingAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    ensureStatus(current, ['CHECKED_IN'], 'Somente veiculos em portaria podem iniciar recebimento');

    return this.updateWithHistory(actor, current, {
      status: 'RECEIVING',
      dock: input.dock,
      gate_notes: input.notes ?? current.gate_notes,
      receiving_started_at: new Date().toISOString()
    }, 'START_RECEIVING', input.notes ?? null);
  }

  async complete(actor: AuthUser, id: string, notes?: string) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    ensureStatus(current, ['RECEIVING'], 'Somente recebimentos iniciados podem ser liberados');

    const updated = await this.updateWithHistory(actor, current, {
      status: 'COMPLETED',
      completed_at: new Date().toISOString()
    }, 'COMPLETE', notes ?? null);

    await this.notifications.sendScheduleNotification(updated, 'MANUAL', {
      notes: notes ?? 'Entrega finalizada e veiculo liberado pelo centro de distribuicao.'
    });
    return updated;
  }

  async reject(actor: AuthUser, id: string, reason: string) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);

    const updated = await this.updateWithHistory(actor, current, {
      status: 'REJECTED',
      rejection_reason: reason
    }, 'REJECT', reason);

    await this.notifications.sendScheduleNotification(updated, 'REJECTION', { notes: reason });
    return updated;
  }

  async cancel(actor: AuthUser, id: string, reason: string) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);

    const updated = await this.updateWithHistory(actor, current, {
      status: 'CANCELED',
      cancellation_reason: reason
    }, 'CANCEL', reason);

    await this.notifications.sendScheduleNotification(updated, 'CANCELLATION', { notes: reason });
    return updated;
  }

  async reschedule(
    actor: AuthUser,
    id: string,
    input: { requested_date: string; requested_time: string; notes?: string }
  ) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);

    const updated = await this.updateWithHistory(actor, current, {
      status: 'RESCHEDULED',
      rescheduled_from_date: current.requested_date,
      rescheduled_from_time: current.requested_time,
      requested_date: input.requested_date,
      requested_time: input.requested_time
    }, 'RESCHEDULE', input.notes ?? null);

    await this.notifications.sendScheduleNotification(updated, 'RESCHEDULE', { notes: input.notes });
    return updated;
  }

  async noShow(actor: AuthUser, id: string, notes?: string) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    ensureNoShowEligible(current);

    const defaultNotes = 'No-show registrado: fornecedor nao compareceu e nao houve movimentacao pela portaria.';
    const historyNotes = notes?.trim() || `${defaultNotes} Ocorrencia registrada como notificacao/multa por nao comparecimento.`;
    const updated = await this.updateWithHistory(actor, current, {
      status: 'NO_SHOW'
    }, 'NO_SHOW', historyNotes);

    await this.notifications.sendScheduleNotification(updated, 'NO_SHOW', {
      notes: historyNotes,
      subject: `No-show registrado - pedido ${updated.order_number}`,
      message: [
        'Foi registrado no-show para este agendamento.',
        '',
        `Fornecedor: ${updated.supplier_name}`,
        `Pedido: ${updated.order_number}`,
        `Data: ${updated.requested_date}`,
        `Horario: ${updated.requested_time}`,
        'Ocorrencia: notificacao/multa por nao comparecimento.',
        `Observacoes: ${historyNotes}`
      ].join('\n')
    });

    return updated;
  }

  async update(actor: AuthUser, id: string, input: UpdateScheduleRecord) {
    ensureManageAccess(actor);
    const current = await this.requireSchedule(id);
    ensureMutable(current);
    return this.updateWithHistory(actor, current, input, 'UPDATE', null);
  }

  private async requireSchedule(id: string) {
    const schedule = await this.repositories.schedules.findById(id);
    if (!schedule) throw new AppError(404, 'Agendamento nao encontrado', 'SCHEDULE_NOT_FOUND');
    return schedule;
  }

  private async updateWithHistory(
    actor: AuthUser,
    current: Schedule,
    data: UpdateScheduleRecord,
    action: string,
    notes?: string | null
  ) {
    const updated = await this.repositories.schedules.update(current.id, data);
    if (!updated) throw new AppError(404, 'Agendamento nao encontrado', 'SCHEDULE_NOT_FOUND');

    await this.repositories.histories.create({
      schedule_id: current.id,
      user_id: actor.id,
      action,
      previous_data: current,
      new_data: updated,
      notes: notes ?? null
    });

    return updated;
  }
}

export { canManageSchedules };
