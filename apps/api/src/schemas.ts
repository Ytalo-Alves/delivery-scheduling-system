import { z } from 'zod';
import { LOAD_TYPES, ROLES, SCHEDULE_STATUSES } from './domain.js';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use data no formato YYYY-MM-DD');

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use horario no formato HH:mm');

const invoiceFileUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine(
    (value) => value.startsWith('invoice://') && value.length > 'invoice://'.length && !/[\r\n]/.test(value),
    'Use um arquivo de nota fiscal enviado pela aplicacao'
  );

export const idParamSchema = z.object({
  id: z.string().min(1)
});

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(255)
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  role: z.enum(ROLES)
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    email: z.string().trim().email().max(255).optional(),
    password: z.string().min(8).max(128).optional(),
    role: z.enum(ROLES).optional(),
    is_active: z.boolean().optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Informe ao menos um campo');

export const createScheduleSchema = z.object({
  supplier_name: z.string().trim().min(2).max(160),
  order_number: z.string().trim().min(1).max(80),
  cargo_type: z.string().trim().min(2).max(120),
  load_type: z.enum(LOAD_TYPES),
  requested_date: dateSchema,
  requested_time: timeSchema,
  quantity_volumes: z.coerce.number().int().positive(),
  quantity_items: z.coerce.number().int().positive(),
  invoice_file_url: invoiceFileUrlSchema,
  observations: z.string().trim().max(1000).optional()
});

export const updateScheduleSchema = createScheduleSchema
  .omit({ observations: true })
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Informe ao menos um campo');

export const rejectScheduleSchema = z.object({
  reason: z.string().trim().min(3).max(1000)
});

export const cancelScheduleSchema = z.object({
  reason: z.string().trim().min(3).max(1000)
});

export const rescheduleSchema = z.object({
  requested_date: dateSchema,
  requested_time: timeSchema,
  notes: z.string().trim().max(1000).optional()
});

export const approveSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});

export const checkInSchema = z.object({
  vehicle_plate: z.string().trim().min(3).max(20),
  driver_name: z.string().trim().min(2).max(120),
  driver_document: z.string().trim().min(3).max(40),
  driver_phone: z.string().trim().max(40).optional(),
  driver_photo_url: z.string().trim().max(1000).optional(),
  dock: z.string().trim().min(1).max(40).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const driverQuerySchema = z.object({
  document: z.string().trim().min(3).max(40)
});

export const startReceivingSchema = z.object({
  dock: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(1000).optional()
});

export const completeScheduleSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});

export const noShowScheduleSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});

export const scheduleQuerySchema = z.object({
  status: z.enum(SCHEDULE_STATUSES).optional(),
  client_id: z.string().optional(),
  supplier_name: z.string().trim().optional(),
  order_number: z.string().trim().optional(),
  date: dateSchema.optional(),
  start_date: dateSchema.optional(),
  end_date: dateSchema.optional(),
  cargo_type: z.string().trim().optional()
});

export const notificationQuerySchema = z.object({
  client_id: z.string().optional(),
  schedule_id: z.string().optional(),
  status: z.enum(['PENDING', 'SENT', 'FAILED']).optional()
});

export const manualNotificationSchema = z.object({
  subject: z.string().trim().min(3).max(160).optional(),
  message: z.string().trim().min(3).max(2000).optional()
});
