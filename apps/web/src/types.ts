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
  | 'REJECTED'
  | 'RESCHEDULED'
  | 'CANCELED'
  | 'COMPLETED';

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
  client_id: string;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
  histories?: ScheduleHistory[];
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
    pending: number;
    approved: number;
    canceled: number;
    future: number;
  };
  latest_requests: Schedule[];
  next_deliveries: Schedule[];
};

export type ReportData = {
  filters: Record<string, string>;
  totals: {
    total: number;
    approved: number;
    rejected: number;
    canceled: number;
    rescheduled: number;
    pending: number;
    completed: number;
    quantity_volumes: number;
    quantity_items: number;
  };
  items: Schedule[];
};
