import { randomUUID } from 'node:crypto';
import type {
  Driver,
  Notification,
  Schedule,
  ScheduleFilters,
  ScheduleHistory,
  User
} from '../domain.js';
import { nowIso } from '../domain.js';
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

function copy<T>(value: T): T {
  return structuredClone(value);
}

function includesInsensitive(value: string, query?: string) {
  if (!query) return true;
  return value.toLowerCase().includes(query.toLowerCase());
}

function matchSchedule(schedule: Schedule, filters?: ScheduleFilters) {
  if (!filters) return true;
  if (filters.status && schedule.status !== filters.status) return false;
  if (filters.client_id && schedule.client_id !== filters.client_id) return false;
  if (!includesInsensitive(schedule.supplier_name, filters.supplier_name)) return false;
  if (!includesInsensitive(schedule.order_number, filters.order_number)) return false;
  if (!includesInsensitive(schedule.cargo_type, filters.cargo_type)) return false;
  if (filters.date && schedule.requested_date !== filters.date) return false;
  if (filters.start_date && schedule.requested_date < filters.start_date) return false;
  if (filters.end_date && schedule.requested_date > filters.end_date) return false;
  return true;
}

export class MemoryRepositories implements Repositories {
  private userRecords: User[];
  private scheduleRecords: Schedule[];
  private historyRecords: ScheduleHistory[];
  private notificationRecords: Notification[];
  private driverRecords: Driver[];

  constructor(seed?: {
    users?: User[];
    schedules?: Schedule[];
    histories?: ScheduleHistory[];
    notifications?: Notification[];
    drivers?: Driver[];
  }) {
    this.userRecords = copy(seed?.users ?? []);
    this.scheduleRecords = copy(seed?.schedules ?? []);
    this.historyRecords = copy(seed?.histories ?? []);
    this.notificationRecords = copy(seed?.notifications ?? []);
    this.driverRecords = copy(seed?.drivers ?? []);
  }

  users = {
    create: async (data: CreateUserRecord) => {
      const timestamp = nowIso();
      const user: User = {
        id: randomUUID(),
        name: data.name,
        email: data.email.toLowerCase(),
        password_hash: data.password_hash,
        role: data.role,
        is_active: data.is_active ?? true,
        created_at: timestamp,
        updated_at: timestamp
      };
      this.userRecords.push(user);
      return copy(user);
    },

    findByEmail: async (email: string) => {
      const user = this.userRecords.find((item) => item.email === email.toLowerCase());
      return user ? copy(user) : null;
    },

    findById: async (id: string) => {
      const user = this.userRecords.find((item) => item.id === id);
      return user ? copy(user) : null;
    },

    list: async () => copy(this.userRecords).sort((a, b) => a.name.localeCompare(b.name)),

    update: async (id: string, data: UpdateUserRecord) => {
      const index = this.userRecords.findIndex((item) => item.id === id);
      if (index < 0) return null;
      this.userRecords[index] = {
        ...this.userRecords[index],
        ...data,
        email: data.email ? data.email.toLowerCase() : this.userRecords[index].email,
        updated_at: nowIso()
      };
      return copy(this.userRecords[index]);
    },

    deactivate: async (id: string) => {
      const index = this.userRecords.findIndex((item) => item.id === id);
      if (index < 0) return null;
      this.userRecords[index] = {
        ...this.userRecords[index],
        is_active: false,
        updated_at: nowIso()
      };
      return copy(this.userRecords[index]);
    },

    activate: async (id: string) => {
      const index = this.userRecords.findIndex((item) => item.id === id);
      if (index < 0) return null;
      this.userRecords[index] = {
        ...this.userRecords[index],
        is_active: true,
        updated_at: nowIso()
      };
      return copy(this.userRecords[index]);
    }
  };

  schedules = {
    create: async (data: CreateScheduleRecord) => {
      const timestamp = nowIso();
      const schedule: Schedule = {
        id: randomUUID(),
        ...data,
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
        approved_by: null,
        created_at: timestamp,
        updated_at: timestamp
      };
      this.scheduleRecords.push(schedule);
      return copy(schedule);
    },

    findById: async (id: string) => {
      const schedule = this.scheduleRecords.find((item) => item.id === id);
      return schedule ? copy(schedule) : null;
    },

    list: async (filters?: ScheduleFilters) => {
      return copy(this.scheduleRecords)
        .filter((schedule) => matchSchedule(schedule, filters))
        .sort((a, b) => {
          const dateSort = a.requested_date.localeCompare(b.requested_date);
          return dateSort !== 0 ? dateSort : a.requested_time.localeCompare(b.requested_time);
        });
    },

    update: async (id: string, data: UpdateScheduleRecord) => {
      const index = this.scheduleRecords.findIndex((item) => item.id === id);
      if (index < 0) return null;
      this.scheduleRecords[index] = {
        ...this.scheduleRecords[index],
        ...data,
        updated_at: nowIso()
      };
      return copy(this.scheduleRecords[index]);
    }
  };

  histories = {
    create: async (data: CreateHistoryRecord) => {
      const history: ScheduleHistory = {
        id: randomUUID(),
        ...data,
        created_at: nowIso()
      };
      this.historyRecords.push(history);
      return copy(history);
    },

    listBySchedule: async (scheduleId: string) => {
      return copy(this.historyRecords)
        .filter((history) => history.schedule_id === scheduleId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
    }
  };

  notifications = {
    create: async (data: CreateNotificationRecord) => {
      const notification: Notification = {
        id: randomUUID(),
        ...data,
        sent_at: data.sent_at ?? null
      };
      this.notificationRecords.push(notification);
      return copy(notification);
    },

    list: async (filters?: NotificationFilters) => {
      return copy(this.notificationRecords)
        .filter((notification) => {
          if (!filters) return true;
          if (filters.client_id && notification.client_id !== filters.client_id) return false;
          if (filters.schedule_id && notification.schedule_id !== filters.schedule_id) return false;
          if (filters.status && notification.status !== filters.status) return false;
          return true;
        })
        .sort((a, b) => (b.sent_at ?? '').localeCompare(a.sent_at ?? ''));
    }
  };

  drivers = {
    findByDocument: async (document: string) => {
      const driver = this.driverRecords.find((item) => item.document === document);
      return driver ? copy(driver) : null;
    },

    upsert: async (data: UpsertDriverRecord) => {
      const existingIndex = this.driverRecords.findIndex((item) => item.document === data.document);
      const timestamp = nowIso();
      if (existingIndex >= 0) {
        this.driverRecords[existingIndex] = {
          ...this.driverRecords[existingIndex],
          name: data.name,
          phone: data.phone ?? null,
          photo_url: data.photo_url ?? this.driverRecords[existingIndex].photo_url,
          updated_at: timestamp
        };
        return copy(this.driverRecords[existingIndex]);
      }

      const driver: Driver = {
        id: randomUUID(),
        name: data.name,
        document: data.document,
        phone: data.phone ?? null,
        photo_url: data.photo_url ?? null,
        created_at: timestamp,
        updated_at: timestamp
      };
      this.driverRecords.push(driver);
      return copy(driver);
    }
  };
}
