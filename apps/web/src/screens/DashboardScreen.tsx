import { CalendarDays, Check, ClipboardList, Clock, PackageCheck, Route, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, LoadingSkeleton, Panel, StatCard, StatusBadge } from '../components/ui';
import type { DashboardData, Schedule } from '../types';
import { formatDate } from '../utils';

const cards = [
  { key: 'today', label: 'Agendamentos de hoje', icon: CalendarDays, tone: 'blue', hint: 'Janelas previstas para o dia' },
  { key: 'approved', label: 'Entregas confirmadas', icon: PackageCheck, tone: 'green', hint: 'Liberadas para recebimento' },
  { key: 'pending', label: 'Agendamentos pendentes', icon: Clock, tone: 'amber', hint: 'Aguardando decisão' },
  { key: 'canceled', label: 'Cancelados', icon: XCircle, tone: 'red', hint: 'Interrompidos' },
  { key: 'future', label: 'Próximos horários', icon: ClipboardList, tone: 'slate', hint: 'Janelas futuras registradas' }
] as const;

export function DashboardScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    try {
      const response = await api.get<DashboardData>('/dashboard');
      setData(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  async function approveSchedule(id: string) {
    setApprovingId(id);
    try {
      await api.patch(`/schedules/${id}/approve`, {});
      onSuccess('Agendamento aprovado.');
      await loadDashboard();
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setApprovingId(null);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map((card) => <div key={card.key} className="h-36 animate-pulse rounded-2xl bg-white ring-1 ring-slate-200" />)}
        </div>
        <Panel><LoadingSkeleton rows={5} /></Panel>
      </div>
    );
  }

  const pendingRequests = (data?.latest_requests ?? []).filter((schedule) => schedule.status === 'PENDING').slice(0, 6);
  const nextDeliveries = (data?.next_deliveries ?? []).slice(0, 5);

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <StatCard
              key={card.key}
              label={card.label}
              value={data?.totals[card.key] ?? 0}
              icon={<Icon size={22} />}
              tone={card.tone}
              hint={card.hint}
            />
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
      <Panel className="overflow-hidden">
        <header className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Fila de aprovação</h2>
            <p className="text-sm text-slate-500">Pedidos pendentes que podem ser liberados direto daqui.</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-100">
            <Clock size={14} />
            {pendingRequests.length} pendentes
          </span>
        </header>
        <div className="divide-y divide-slate-100">
          {pendingRequests.map((schedule) => (
            <article key={schedule.id} className="grid gap-4 px-5 py-4 transition hover:bg-slate-50 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="grid gap-3 sm:grid-cols-[150px_1fr_auto] sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-950">{formatDate(schedule.requested_date)}</p>
                  <p className="mt-1 text-xs text-slate-500">{schedule.requested_time}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-950">{schedule.supplier_name}</p>
                  <p className="mt-1 text-sm text-slate-500">Pedido {schedule.order_number} - {schedule.cargo_type}</p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
              <Button
                type="button"
                icon={<Check size={16} />}
                loading={approvingId === schedule.id}
                onClick={() => approveSchedule(schedule.id)}
              >
                Confirmar
              </Button>
            </article>
          ))}
          {pendingRequests.length === 0 ? (
            <EmptyState title="Sem aprovações pendentes" description="Novas solicitações pendentes aparecerão nesta fila." icon={<ClipboardList size={22} />} />
          ) : null}
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Próximos agendamentos</h2>
            <p className="text-sm text-slate-500">Entregas futuras com janela definida.</p>
          </div>
          <Route size={20} className="text-blue-600" />
        </header>
        <div className="divide-y divide-slate-100">
          {nextDeliveries.map((schedule) => <NextDelivery key={schedule.id} schedule={schedule} />)}
          {nextDeliveries.length === 0 ? (
            <EmptyState title="Nenhuma próxima entrega" description="Quando houver agendas futuras, elas aparecerão aqui." icon={<CalendarDays size={22} />} />
          ) : null}
        </div>
      </Panel>
      </div>
    </div>
  );
}

function NextDelivery({ schedule }: { schedule: Schedule }) {
  return (
    <article className="grid gap-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-950">{schedule.supplier_name}</p>
          <p className="mt-1 text-xs text-slate-500">Pedido {schedule.order_number}</p>
        </div>
        <StatusBadge status={schedule.status} />
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <Info label="Data" value={formatDate(schedule.requested_date)} />
        <Info label="Horário" value={schedule.requested_time} />
        <Info label="Carga" value={schedule.cargo_type} />
        <Info label="Volumes" value={schedule.quantity_volumes} />
      </div>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-[11px] font-medium uppercase text-slate-500">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-slate-800">{value}</p>
    </div>
  );
}
