import { CalendarDays, Check, ClipboardList, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui';
import type { DashboardData } from '../types';
import { formatDate } from '../utils';

const cards = [
  { key: 'today', label: 'Hoje', icon: CalendarDays, tone: 'blue', hint: 'Janelas do dia' },
  { key: 'pending', label: 'Pendentes', icon: Clock, tone: 'amber', hint: 'Aguardando decisao' },
  { key: 'approved', label: 'Aprovados', icon: PackageCheck, tone: 'green', hint: 'Liberados para doca' },
  { key: 'canceled', label: 'Cancelados', icon: XCircle, tone: 'red', hint: 'Interrompidos' },
  { key: 'future', label: 'Futuros', icon: ClipboardList, tone: 'slate', hint: 'Proximas agendas' }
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
    return <Panel><LoadingState label="Carregando dashboard operacional..." /></Panel>;
  }

  return (
    <div className="grid gap-6">
      <Panel className="overflow-hidden">
        <div className="grid gap-0 lg:grid-cols-[1.5fr_1fr]">
          <div className="p-6">
            <p className="text-sm font-medium text-slate-500">Visao operacional</p>
            <h2 className="mt-2 max-w-2xl text-2xl font-semibold tracking-[-0.02em] text-slate-950">
              Priorize pendencias, acompanhe as entregas do dia e antecipe as proximas janelas.
            </h2>
          </div>
          <div className="grid grid-cols-2 border-t border-slate-200 bg-slate-50 lg:border-l lg:border-t-0">
            <div className="p-5">
              <p className="text-sm text-slate-500">Hoje</p>
              <strong className="mt-2 block text-3xl font-semibold tracking-[-0.03em] text-slate-950">{data?.totals.today ?? 0}</strong>
            </div>
            <div className="border-l border-slate-200 p-5">
              <p className="text-sm text-slate-500">Pendentes</p>
              <strong className="mt-2 block text-3xl font-semibold tracking-[-0.03em] text-amber-700">{data?.totals.pending ?? 0}</strong>
            </div>
          </div>
        </div>
      </Panel>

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

      <Panel className="overflow-hidden">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Fila de aprovação</h2>
            <p className="text-sm text-slate-500">Pedidos pendentes que podem ser liberados direto do dashboard.</p>
          </div>
          <Clock size={20} className="text-amber-600" />
        </header>
        <div className="divide-y divide-slate-100">
          {(data?.latest_requests ?? []).filter((schedule) => schedule.status === 'PENDING').slice(0, 5).map((schedule) => (
            <article key={schedule.id} className="grid gap-4 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-center">
                <div>
                  <p className="text-sm font-medium text-slate-950">{formatDate(schedule.requested_date)}</p>
                  <p className="mt-1 text-xs text-slate-500">{schedule.requested_time}</p>
                </div>
                <div>
                  <p className="font-medium text-slate-950">{schedule.supplier_name}</p>
                  <p className="mt-1 text-sm text-slate-500">Pedido {schedule.order_number} · {schedule.cargo_type}</p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
              <Button
                type="button"
                icon={<Check size={16} />}
                loading={approvingId === schedule.id}
                onClick={() => approveSchedule(schedule.id)}
              >
                Aprovar
              </Button>
            </article>
          ))}
          {(data?.latest_requests ?? []).filter((schedule) => schedule.status === 'PENDING').length === 0 ? (
            <EmptyState title="Sem aprovacoes pendentes" description="Novas solicitacoes pendentes aparecerao nesta fila." icon={<ClipboardList size={22} />} />
          ) : null}
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel className="overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Solicitacoes pendentes</h2>
              <p className="text-sm text-slate-500">Fila recente de entrada</p>
            </div>
            <Clock size={20} className="text-amber-600" />
          </header>
          <div className="divide-y divide-slate-100">
            {(data?.latest_requests ?? []).map((schedule) => (
              <article key={schedule.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-medium text-slate-950">{schedule.supplier_name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Pedido {schedule.order_number} · {schedule.cargo_type}
                  </p>
                </div>
                <StatusBadge status={schedule.status} />
              </article>
            ))}
            {data?.latest_requests.length === 0 ? (
              <EmptyState title="Nenhuma solicitacao recente" description="Novos pedidos de agendamento aparecem aqui." icon={<ClipboardList size={22} />} />
            ) : null}
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Proximas entregas</h2>
              <p className="text-sm text-slate-500">Agenda operacional por chegada</p>
            </div>
            <Truck size={20} className="text-blue-600" />
          </header>
          <div className="divide-y divide-slate-100">
            {(data?.next_deliveries ?? []).map((schedule) => (
              <article key={schedule.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-12 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-medium text-slate-700 ring-1 ring-slate-200">
                    {schedule.requested_time}
                  </span>
                  <div>
                    <p className="font-medium text-slate-950">{schedule.supplier_name}</p>
                    <p className="text-sm text-slate-500">
                      {formatDate(schedule.requested_date)} as {schedule.requested_time}
                    </p>
                  </div>
                </div>
                <StatusBadge status={schedule.status} />
              </article>
            ))}
            {data?.next_deliveries.length === 0 ? (
              <EmptyState title="Nenhuma entrega futura" description="Entregas aprovadas ou futuras serao destacadas nesta area." icon={<Truck size={22} />} />
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
