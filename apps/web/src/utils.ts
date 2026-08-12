import type { Role, ScheduleStatus } from './types';

export function formatDate(value: string) {
  if (!value) return '-';
  return new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR');
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('pt-BR');
}

export function canManageSchedules(role: Role) {
  return role === 'ADMIN' || role === 'USER';
}

export const statusOptions: { value: ScheduleStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pendente' },
  { value: 'APPROVED', label: 'Confirmado' },
  { value: 'CHECKED_IN', label: 'Na portaria' },
  { value: 'RECEIVING', label: 'Em recebimento' },
  { value: 'REJECTED', label: 'Recusado' },
  { value: 'RESCHEDULED', label: 'Remarcado' },
  { value: 'CANCELED', label: 'Cancelado' },
  { value: 'COMPLETED', label: 'Concluido' },
  { value: 'NO_SHOW', label: 'No-show' }
];
