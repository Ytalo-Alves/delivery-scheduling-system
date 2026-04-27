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

    const todaySchedules = schedules.filter((schedule) => schedule.requested_date === today);
    const futureSchedules = schedules.filter((schedule) => schedule.requested_date > today);

    return {
      totals: {
        today: todaySchedules.length,
        pending: countByStatus(schedules, 'PENDING'),
        approved: countByStatus(schedules, 'APPROVED'),
        canceled: countByStatus(schedules, 'CANCELED'),
        future: futureSchedules.length
      },
      latest_requests: schedules
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 5),
      next_deliveries: schedules
        .filter((schedule) => schedule.requested_date >= today && schedule.status !== 'CANCELED')
        .slice(0, 5)
    };
  }
}
