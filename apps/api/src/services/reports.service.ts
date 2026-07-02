import type { AuthUser, Schedule, ScheduleFilters, ScheduleStatus } from '../domain.js';
import { AppError } from '../errors.js';
import type { Repositories } from '../repositories/index.js';

function ensureCanReport(actor: AuthUser) {
  if (actor.role === 'CLIENT') {
    throw new AppError(403, 'Cliente nao pode gerar relatorios gerais', 'FORBIDDEN');
  }
}

function countByStatus(schedules: Schedule[], status: ScheduleStatus) {
  return schedules.filter((schedule) => schedule.status === status).length;
}

function escapeCsv(value: unknown) {
  const text = String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function minutesBetween(start: string | null, end: string | null) {
  if (!start || !end) return null;
  const diff = new Date(end).getTime() - new Date(start).getTime();
  if (!Number.isFinite(diff) || diff < 0) return null;
  return Math.round(diff / 60000);
}

export class ReportsService {
  constructor(private readonly repositories: Repositories) {}

  async schedules(actor: AuthUser, filters?: ScheduleFilters) {
    ensureCanReport(actor);
    const schedules = await this.repositories.schedules.list(filters);

    return {
      filters: filters ?? {},
      totals: {
        total: schedules.length,
        approved: countByStatus(schedules, 'APPROVED'),
        checked_in: countByStatus(schedules, 'CHECKED_IN'),
        receiving: countByStatus(schedules, 'RECEIVING'),
        rejected: countByStatus(schedules, 'REJECTED'),
        canceled: countByStatus(schedules, 'CANCELED'),
        rescheduled: countByStatus(schedules, 'RESCHEDULED'),
        pending: countByStatus(schedules, 'PENDING'),
        completed: countByStatus(schedules, 'COMPLETED'),
        quantity_volumes: schedules.reduce((sum, item) => sum + item.quantity_volumes, 0),
        quantity_items: schedules.reduce((sum, item) => sum + item.quantity_items, 0)
      },
      items: schedules
    };
  }

  async exportCsv(actor: AuthUser, filters?: ScheduleFilters) {
    const report = await this.schedules(actor, filters);
    const headers = [
      'id',
      'supplier_name',
      'order_number',
      'cargo_type',
      'load_type',
      'requested_date',
      'requested_time',
      'quantity_volumes',
      'quantity_items',
      'status',
      'client_id'
    ];

    const rows = report.items.map((schedule) =>
      headers.map((header) => escapeCsv(schedule[header as keyof Schedule])).join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  }

  async dashboard(actor: AuthUser) {
    const schedules = await this.repositories.schedules.list(
      actor.role === 'CLIENT' ? { client_id: actor.id } : undefined
    );
    const today = new Date().toISOString().slice(0, 10);
    const month = today.slice(0, 7);

    const todaySchedules = schedules.filter((schedule) => schedule.requested_date === today);
    const monthSchedules = schedules.filter((schedule) => schedule.requested_date.startsWith(month));
    const futureSchedules = schedules.filter((schedule) => schedule.requested_date > today);
    const receivedMonthSchedules = monthSchedules.filter((schedule) => schedule.status === 'COMPLETED');
    const receivingDurations = receivedMonthSchedules
      .map((schedule) => minutesBetween(schedule.receiving_started_at, schedule.completed_at))
      .filter((duration): duration is number => duration !== null);
    const averageReceivingMinutes = receivingDurations.length
      ? Math.round(receivingDurations.reduce((sum, duration) => sum + duration, 0) / receivingDurations.length)
      : 0;

    return {
      totals: {
        today: todaySchedules.length,
        pending: countByStatus(schedules, 'PENDING'),
        approved: countByStatus(schedules, 'APPROVED'),
        checked_in: countByStatus(schedules, 'CHECKED_IN'),
        receiving: countByStatus(schedules, 'RECEIVING'),
        completed: countByStatus(schedules, 'COMPLETED'),
        canceled: countByStatus(schedules, 'CANCELED'),
        future: futureSchedules.length,
        month: monthSchedules.length,
        month_received: receivedMonthSchedules.length,
        month_received_volumes: receivedMonthSchedules.reduce((sum, schedule) => sum + schedule.quantity_volumes, 0),
        month_received_items: receivedMonthSchedules.reduce((sum, schedule) => sum + schedule.quantity_items, 0),
        average_receiving_minutes: averageReceivingMinutes
      },
      analytics: {
        status_distribution: [
          { label: 'Pendente', value: countByStatus(monthSchedules, 'PENDING') },
          { label: 'Confirmado', value: countByStatus(monthSchedules, 'APPROVED') },
          { label: 'Na portaria', value: countByStatus(monthSchedules, 'CHECKED_IN') },
          { label: 'Recebendo', value: countByStatus(monthSchedules, 'RECEIVING') },
          { label: 'Finalizado', value: countByStatus(monthSchedules, 'COMPLETED') }
        ],
        performance: [
          { label: 'Meta', value: 45 },
          { label: 'Média atual', value: averageReceivingMinutes },
          { label: 'Maior tempo', value: receivingDurations.length ? Math.max(...receivingDurations) : 0 }
        ]
      },
      detail_lists: {
        today_schedules: todaySchedules,
        month_schedules: monthSchedules,
        received_month_schedules: receivedMonthSchedules,
        receiving_time_schedules: receivedMonthSchedules.map((schedule) => ({
          ...schedule,
          receiving_minutes: minutesBetween(schedule.receiving_started_at, schedule.completed_at) ?? 0
        }))
      },
      latest_requests: schedules
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 5),
      next_deliveries: schedules
        .filter((schedule) => schedule.requested_date >= today && !['CANCELED', 'COMPLETED', 'REJECTED'].includes(schedule.status))
        .slice(0, 5),
      operational_board: schedules
        .filter((schedule) => schedule.requested_date >= today && !['CANCELED', 'REJECTED'].includes(schedule.status))
        .slice()
        .sort((a, b) => {
          const statusPriority: Record<ScheduleStatus, number> = {
            RECEIVING: 0,
            CHECKED_IN: 1,
            APPROVED: 2,
            RESCHEDULED: 3,
            PENDING: 4,
            COMPLETED: 5,
            CANCELED: 6,
            REJECTED: 7
          };
          const statusSort = statusPriority[a.status] - statusPriority[b.status];
          if (statusSort !== 0) return statusSort;
          const dateSort = a.requested_date.localeCompare(b.requested_date);
          return dateSort !== 0 ? dateSort : a.requested_time.localeCompare(b.requested_time);
        })
        .slice(0, 12)
    };
  }
}
