export const ROLES = ['ADMIN', 'USER', 'CLIENT'] as const;
export type Role = (typeof ROLES)[number];

export const LOAD_TYPES = ['PALETIZADA', 'BATIDA'] as const;
export type LoadType = (typeof LOAD_TYPES)[number];

export const SCHEDULE_STATUSES = [
  'PENDING',
  'APPROVED',
  'CHECKED_IN',
  'RECEIVING',
  'REJECTED',
  'RESCHEDULED',
  'CANCELED',
  'COMPLETED',
  'NO_SHOW'
] as const;
export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'APPROVAL',
  'REJECTION',
  'CANCELLATION',
  'RESCHEDULE',
  'NO_SHOW',
  'MANUAL'
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'FAILED'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type User = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type PublicUser = Omit<User, 'password_hash'>;

export type Driver = {
  id: string;
  name: string;
  document: string;
  phone: string | null;
  photo_url: string | null;
  created_at: string;
  updated_at: string;
};

export type PublicDriver = Pick<Driver, 'id' | 'name'>;

export type Schedule = {
  id: string;
  supplier_name: string;
  order_number: string;
  cargo_type: string;
  load_type: LoadType;
  requested_date: string;
  requested_time: string;
  quantity_volumes: number;
  quantity_items: number;
  invoice_file_url: string;
  status: ScheduleStatus;
  rejection_reason: string | null;
  cancellation_reason: string | null;
  rescheduled_from_date: string | null;
  rescheduled_from_time: string | null;
  dock: string | null;
  vehicle_plate: string | null;
  driver_name: string | null;
  gate_notes: string | null;
  driver_id: string | null;
  checked_in_at: string | null;
  receiving_started_at: string | null;
  completed_at: string | null;
  client_id: string;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ScheduleHistory = {
  id: string;
  schedule_id: string;
  user_id: string;
  action: string;
  previous_data: unknown | null;
  new_data: unknown | null;
  notes: string | null;
  created_at: string;
};

export type Notification = {
  id: string;
  schedule_id: string;
  client_id: string;
  type: NotificationType;
  email: string;
  subject: string;
  message: string;
  sent_at: string | null;
  status: NotificationStatus;
};

export type ScheduleFilters = {
  status?: ScheduleStatus;
  client_id?: string;
  supplier_name?: string;
  order_number?: string;
  date?: string;
  start_date?: string;
  end_date?: string;
  cargo_type?: string;
};

export type PublicSchedule = Schedule & {
  client?: PublicUser;
  histories?: ScheduleHistory[];
};

export function toPublicUser(user: User): PublicUser {
  const { password_hash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

export function toPublicDriver(driver: Driver): PublicDriver {
  return {
    id: driver.id,
    name: driver.name
  };
}

export function nowIso() {
  return new Date().toISOString();
}
