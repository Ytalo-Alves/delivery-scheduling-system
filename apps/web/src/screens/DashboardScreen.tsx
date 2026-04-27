import { CalendarDays, Check, ClipboardList, Clock, PackageCheck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui';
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

      <Panel className="overflow-hidden border-white/10 bg-[#111827] shadow-2xl shadow-black/10">
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Fila de aprovação</h2>
            <p className="text-sm text-slate-400">Pedidos pendentes que podem ser liberados direto daqui.</p>
          </div>
          <Clock size={20} className="text-indigo-300" />
        </header>
        <div className="divide-y divide-white/10">
          {(data?.latest_requests ?? []).filter((schedule) => schedule.status === 'PENDING').slice(0, 5).map((schedule) => (
            <article key={schedule.id} className="grid gap-4 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
              <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-center">
                <div>
                  <p className="text-sm font-medium text-white">{formatDate(schedule.requested_date)}</p>
                  <p className="mt-1 text-xs text-slate-500">{schedule.requested_time}</p>
                </div>
                <div>
                  <p className="font-medium text-white">{schedule.supplier_name}</p>
                  <p className="mt-1 text-sm text-slate-400">Pedido {schedule.order_number} · {schedule.cargo_type}</p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
              <Button
                type="button"
                icon={<Check size={16} />}
                loading={approvingId === schedule.id}
                className="bg-indigo-500 hover:bg-indigo-400"
                onClick={() => approveSchedule(schedule.id)}
              >
                Aprovar
              </Button>
            </article>
          ))}
          {(data?.latest_requests ?? []).filter((schedule) => schedule.status === 'PENDING').length === 0 ? (
            <div className="grid place-items-center px-5 py-12 text-center">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-slate-400 ring-1 ring-white/10">
                <ClipboardList size={22} />
              </span>
              <p className="mt-4 text-sm font-semibold text-white">Sem aprovacoes pendentes</p>
              <p className="mt-1 text-sm text-slate-400">Novas solicitacoes pendentes aparecerao nesta fila.</p>
            </div>
          ) : null}
        </div>
      </Panel>
    </div>
  );
}
