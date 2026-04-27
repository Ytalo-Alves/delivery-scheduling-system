import type {
  Notification,
  NotificationStatus,
  NotificationType,
  Role,
  Schedule,
  ScheduleFilters,
  ScheduleHistory,
  User
} from '../domain.js';

export type CreateUserRecord = {
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active?: boolean;
};

export type UpdateUserRecord = Partial<
  Pick<User, 'name' | 'email' | 'password_hash' | 'role' | 'is_active'>
>;

export type CreateScheduleRecord = Omit<
  Schedule,
  | 'id'
  | 'status'
  | 'rejection_reason'
  | 'cancellation_reason'
  | 'rescheduled_from_date'
  | 'rescheduled_from_time'
  | 'approved_by'
  | 'created_at'
  | 'updated_at'
>;

export type UpdateScheduleRecord = Partial<
  Omit<Schedule, 'id' | 'client_id' | 'created_at' | 'updated_at'>
>;

export type CreateHistoryRecord = Omit<ScheduleHistory, 'id' | 'created_at'>;

export type CreateNotificationRecord = {
  schedule_id: string;
  client_id: string;
  type: NotificationType;
  email: string;
  subject: string;
  message: string;
  sent_at?: string | null;
  status: NotificationStatus;
};

export type NotificationFilters = {
  client_id?: string;
  schedule_id?: string;
  status?: NotificationStatus;
};

export interface UserRepository {
  create(data: CreateUserRecord): Promise<User>;
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  list(): Promise<User[]>;
  update(id: string, data: UpdateUserRecord): Promise<User | null>;
  deactivate(id: string): Promise<User | null>;
}

export interface ScheduleRepository {
  create(data: CreateScheduleRecord): Promise<Schedule>;
  findById(id: string): Promise<Schedule | null>;
  list(filters?: ScheduleFilters): Promise<Schedule[]>;
  update(id: string, data: UpdateScheduleRecord): Promise<Schedule | null>;
}

export interface HistoryRepository {
  create(data: CreateHistoryRecord): Promise<ScheduleHistory>;
  listBySchedule(scheduleId: string): Promise<ScheduleHistory[]>;
}

export interface NotificationRepository {
  create(data: CreateNotificationRecord): Promise<Notification>;
  list(filters?: NotificationFilters): Promise<Notification[]>;
}

export type Repositories = {
  users: UserRepository;
  schedules: ScheduleRepository;
  histories: HistoryRepository;
  notifications: NotificationRepository;
};
