import type { PrismaClient } from '@prisma/client';
import type {
  Driver,
  Notification,
  Schedule,
  ScheduleFilters,
  ScheduleHistory,
  User
} from '../domain.js';
import type {
  CreateHistoryRecord,
  CreateNotificationRecord,
  CreateScheduleRecord,
  CreateUserRecord,
  NotificationFilters,
  Repositories,
  UpdateScheduleRecord,
  UpsertDriverRecord,
  UpdateUserRecord
} from './index.js';

function iso(value: Date) {
  return value.toISOString();
}

function ymd(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : null;
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function toUser(user: {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}): User {
  return {
    ...user,
    role: user.role as User['role'],
    created_at: iso(user.created_at),
    updated_at: iso(user.updated_at)
  };
}

function toSchedule(schedule: {
  id: string;
  supplier_name: string;
  order_number: string;
  cargo_type: string;
  load_type: string;
  requested_date: Date;
  requested_time: string;
  quantity_volumes: number;
  quantity_items: number;
  invoice_file_url: string;
  status: string;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  rescheduled_from_date: Date | null;
  rescheduled_from_time: string | null;
  dock: string | null;
  vehicle_plate: string | null;
  driver_name: string | null;
  gate_notes: string | null;
  driver_id: string | null;
  checked_in_at: Date | null;
  receiving_started_at: Date | null;
  completed_at: Date | null;
  client_id: string;
  approved_by: string | null;
  created_at: Date;
  updated_at: Date;
}): Schedule {
  return {
    ...schedule,
    load_type: schedule.load_type as Schedule['load_type'],
    requested_date: schedule.requested_date.toISOString().slice(0, 10),
    status: schedule.status as Schedule['status'],
    rescheduled_from_date: ymd(schedule.rescheduled_from_date),
    checked_in_at: schedule.checked_in_at ? iso(schedule.checked_in_at) : null,
    receiving_started_at: schedule.receiving_started_at ? iso(schedule.receiving_started_at) : null,
    completed_at: schedule.completed_at ? iso(schedule.completed_at) : null,
    created_at: iso(schedule.created_at),
    updated_at: iso(schedule.updated_at)
  };
}

function toDriver(driver: {
  id: string;
  name: string;
  document: string;
  phone: string | null;
  photo_url: string | null;
  created_at: Date;
  updated_at: Date;
}): Driver {
  return {
    ...driver,
    created_at: iso(driver.created_at),
    updated_at: iso(driver.updated_at)
  };
}

function toHistory(history: {
  id: string;
  schedule_id: string;
  user_id: string;
  action: string;
  previous_data: unknown;
  new_data: unknown;
  notes: string | null;
  created_at: Date;
}): ScheduleHistory {
  return {
    ...history,
    created_at: iso(history.created_at)
  };
}

function toNotification(notification: {
  id: string;
  schedule_id: string;
  client_id: string;
  type: string;
  email: string;
  subject: string;
  message: string;
  sent_at: Date | null;
  status: string;
}): Notification {
  return {
    ...notification,
    type: notification.type as Notification['type'],
    sent_at: notification.sent_at ? iso(notification.sent_at) : null,
    status: notification.status as Notification['status']
  };
}

export class PrismaRepositories implements Repositories {
  constructor(private readonly prisma: PrismaClient) {}

  users = {
    create: async (data: CreateUserRecord) => {
      const user = await this.prisma.user.create({
        data: {
          name: data.name,
          email: data.email.toLowerCase(),
          password_hash: data.password_hash,
          role: data.role,
          is_active: data.is_active ?? true
        }
      });
      return toUser(user);
    },

    findByEmail: async (email: string) => {
      const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
      return user ? toUser(user) : null;
    },

    findById: async (id: string) => {
      const user = await this.prisma.user.findUnique({ where: { id } });
      return user ? toUser(user) : null;
    },

    list: async () => {
      const users = await this.prisma.user.findMany({ orderBy: { name: 'asc' } });
      return users.map(toUser);
    },

    update: async (id: string, data: UpdateUserRecord) => {
      const user = await this.prisma.user
        .update({
          where: { id },
          data: {
            ...data,
            email: data.email?.toLowerCase()
          }
        })
        .catch(() => null);
      return user ? toUser(user) : null;
    },

    deactivate: async (id: string) => {
      const user = await this.prisma.user
        .update({ where: { id }, data: { is_active: false } })
        .catch(() => null);
      return user ? toUser(user) : null;
    },

    activate: async (id: string) => {
      const user = await this.prisma.user
        .update({ where: { id }, data: { is_active: true } })
        .catch(() => null);
      return user ? toUser(user) : null;
    }
  };

  schedules = {
    create: async (data: CreateScheduleRecord) => {
      const schedule = await this.prisma.schedule.create({
        data: {
          ...data,
          requested_date: parseDate(data.requested_date)
        }
      });
      return toSchedule(schedule);
    },

    findById: async (id: string) => {
      const schedule = await this.prisma.schedule.findUnique({ where: { id } });
      return schedule ? toSchedule(schedule) : null;
    },

    list: async (filters?: ScheduleFilters) => {
      const where: Record<string, unknown> = {};
      if (filters?.status) where.status = filters.status;
      if (filters?.client_id) where.client_id = filters.client_id;
      if (filters?.supplier_name) {
        where.supplier_name = { contains: filters.supplier_name, mode: 'insensitive' };
      }
      if (filters?.order_number) {
        where.order_number = { contains: filters.order_number, mode: 'insensitive' };
      }
      if (filters?.cargo_type) {
        where.cargo_type = { contains: filters.cargo_type, mode: 'insensitive' };
      }
      if (filters?.date) where.requested_date = parseDate(filters.date);
      if (filters?.start_date || filters?.end_date) {
        where.requested_date = {
          ...(filters.start_date ? { gte: parseDate(filters.start_date) } : {}),
          ...(filters.end_date ? { lte: parseDate(filters.end_date) } : {})
        };
      }

      const schedules = await this.prisma.schedule.findMany({
        where,
        orderBy: [{ requested_date: 'asc' }, { requested_time: 'asc' }]
      });
      return schedules.map(toSchedule);
    },

    update: async (id: string, data: UpdateScheduleRecord) => {
      const updateData: Record<string, unknown> = { ...data };
      if (data.requested_date) updateData.requested_date = parseDate(data.requested_date);
      if (data.rescheduled_from_date) {
        updateData.rescheduled_from_date = parseDate(data.rescheduled_from_date);
      }

      const schedule = await this.prisma.schedule
        .update({ where: { id }, data: updateData })
        .catch(() => null);
      return schedule ? toSchedule(schedule) : null;
    }
  };

  histories = {
    create: async (data: CreateHistoryRecord) => {
      const history = await this.prisma.scheduleHistory.create({
        data: {
          schedule_id: data.schedule_id,
          user_id: data.user_id,
          action: data.action,
          previous_data: data.previous_data as never,
          new_data: data.new_data as never,
          notes: data.notes
        }
      });
      return toHistory(history);
    },

    listBySchedule: async (scheduleId: string) => {
      const histories = await this.prisma.scheduleHistory.findMany({
        where: { schedule_id: scheduleId },
        orderBy: { created_at: 'asc' }
      });
      return histories.map(toHistory);
    }
  };

  notifications = {
    create: async (data: CreateNotificationRecord) => {
      const notification = await this.prisma.notification.create({
        data: {
          ...data,
          sent_at: data.sent_at ? new Date(data.sent_at) : null
        }
      });
      return toNotification(notification);
    },

    list: async (filters?: NotificationFilters) => {
      const notifications = await this.prisma.notification.findMany({
        where: {
          ...(filters?.client_id ? { client_id: filters.client_id } : {}),
          ...(filters?.schedule_id ? { schedule_id: filters.schedule_id } : {}),
          ...(filters?.status ? { status: filters.status } : {})
        },
        orderBy: { sent_at: 'desc' }
      });
      return notifications.map(toNotification);
    }
  };

  drivers = {
    findByDocument: async (document: string) => {
      const driver = await this.prisma.driver.findUnique({ where: { document } });
      return driver ? toDriver(driver) : null;
    },

    upsert: async (data: UpsertDriverRecord) => {
      const driver = await this.prisma.driver.upsert({
        where: { document: data.document },
        update: {
          name: data.name,
          phone: data.phone ?? null,
          ...(data.photo_url ? { photo_url: data.photo_url } : {})
        },
        create: {
          name: data.name,
          document: data.document,
          phone: data.phone ?? null,
          photo_url: data.photo_url ?? null
        }
      });
      return toDriver(driver);
    }
  };
}
