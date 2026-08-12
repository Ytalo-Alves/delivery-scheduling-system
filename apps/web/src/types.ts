export type Role = 'ADMIN' | 'USER' | 'CLIENT';

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ScheduleStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'CHECKED_IN'
  | 'RECEIVING'
  | 'REJECTED'
  | 'RESCHEDULED'
  | 'CANCELED'
  | 'COMPLETED'
  | 'NO_SHOW';

export type LoadType = 'PALETIZADA' | 'BATIDA';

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
  histories?: ScheduleHistory[];
};

export type Driver = {
  id: string;
  name: string;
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
  type: string;
  email: string;
  subject: string;
  message: string;
  sent_at: string | null;
  status: 'PENDING' | 'SENT' | 'FAILED';
};

export type DashboardData = {
  totals: {
    today: number;
    month: number;
    pending: number;
    approved: number;
    checked_in: number;
    receiving: number;
    completed: number;
    no_show: number;
    canceled: number;
    future: number;
    month_received: number;
    month_received_volumes: number;
    month_received_items: number;
    average_receiving_minutes: number;
  };
  analytics: {
    status_distribution: { label: string; value: number }[];
    performance: { label: string; value: number }[];
  };
  detail_lists: {
    today_schedules: Schedule[];
    month_schedules: Schedule[];
    received_month_schedules: Schedule[];
    receiving_time_schedules: (Schedule & { receiving_minutes: number })[];
  };
  latest_requests: Schedule[];
  next_deliveries: Schedule[];
  operational_board: Schedule[];
};

export type ReportData = {
  filters: Record<string, string>;
  totals: {
    total: number;
    approved: number;
    checked_in: number;
    receiving: number;
    rejected: number;
    canceled: number;
    rescheduled: number;
    pending: number;
    completed: number;
    no_show: number;
    quantity_volumes: number;
    quantity_items: number;
  };
  items: Array<
    Pick<
      Schedule,
      | 'id'
      | 'supplier_name'
      | 'order_number'
      | 'cargo_type'
      | 'load_type'
      | 'requested_date'
      | 'requested_time'
      | 'quantity_volumes'
      | 'quantity_items'
      | 'status'
      | 'dock'
      | 'client_id'
      | 'created_at'
      | 'updated_at'
    >
  >;
};
