import { describe, expect, it } from 'vitest';
import type { AuthUser, Schedule } from '../../domain.js';
import { MemoryRepositories } from '../../repositories/memory.js';
import { ReportsService } from '../../services/reports.service.js';

const admin: AuthUser = {
  id: 'admin-id',
  name: 'Admin',
  email: 'admin@test.com',
  role: 'ADMIN'
};

const client: AuthUser = {
  id: 'client-id',
  name: 'Client',
  email: 'client@test.com',
  role: 'CLIENT'
};

function schedule(overrides: Partial<Schedule>): Schedule {
  const timestamp = new Date().toISOString();
  return {
    id: 'schedule-id',
    supplier_name: 'Fornecedor Alpha',
    order_number: 'PED-1001',
    cargo_type: 'Alimentos',
    load_type: 'PALETIZADA',
    requested_date: '2026-05-10',
    requested_time: '09:00',
    quantity_volumes: 10,
    quantity_items: 50,
    invoice_file_url: 'invoice://nf.pdf',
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
    client_id: 'client-id',
    approved_by: null,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides
  };
}

describe('ReportsService', () => {
  it('calcula totais por status, volumes e itens', async () => {
    const repositories = new MemoryRepositories({
      schedules: [
        schedule({ id: 'pending', status: 'PENDING', quantity_volumes: 10, quantity_items: 20 }),
        schedule({ id: 'approved', status: 'APPROVED', quantity_volumes: 5, quantity_items: 30 }),
        schedule({ id: 'canceled', status: 'CANCELED', quantity_volumes: 3, quantity_items: 10 })
      ]
    });
    const service = new ReportsService(repositories);

    const report = await service.schedules(admin);

    expect(report.totals.total).toBe(3);
    expect(report.totals.approved).toBe(1);
    expect(report.totals.canceled).toBe(1);
    expect(report.totals.pending).toBe(1);
    expect(report.totals.quantity_volumes).toBe(18);
    expect(report.totals.quantity_items).toBe(60);
  });

  it('bloqueia relatorios gerais para CLIENT', async () => {
    const service = new ReportsService(new MemoryRepositories());

    await expect(service.schedules(client)).rejects.toMatchObject({
      statusCode: 403,
      code: 'FORBIDDEN'
    });
  });
});
