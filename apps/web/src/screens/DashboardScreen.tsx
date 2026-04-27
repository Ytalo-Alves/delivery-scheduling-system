import { ArrowRight, CalendarDays, ClipboardList, Clock, PackageCheck, Route, Truck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import { EmptyState, LoadingState, Panel, StatCard, StatusBadge } from '../components/ui';
import type { DashboardData } from '../types';
import { formatDate } from '../utils';

const cards = [
  { key: 'today', label: 'Hoje', icon: CalendarDays, tone: 'teal', hint: 'Janelas do dia' },
  { key: 'pending', label: 'Pendentes', icon: Clock, tone: 'amber', hint: 'Aguardando decisao' },
  { key: 'approved', label: 'Aprovados', icon: PackageCheck, tone: 'emerald', hint: 'Liberados para doca' },
  { key: 'canceled', label: 'Cancelados', icon: XCircle, tone: 'rose', hint: 'Interrompidos' },
  { key: 'future', label: 'Futuros', icon: ClipboardList, tone: 'indigo', hint: 'Proximas agendas' }
] as const;

export function DashboardScreen({ onError }: { onError: (message: string) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardData>('/dashboard')
      .then((response) => setData(response.data))
      .catch((error) => onError(getApiError(error)))
      .finally(() => setLoading(false));
  }, [onError]);

  if (loading) {
    return <Panel><LoadingState label="Carregando dashboard operacional..." /></Panel>;
  }

  return (
    <div className="grid gap-6">
      <section className="overflow-hidden rounded-3xl bg-zinc-950 p-6 text-white shadow-soft">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-teal-400/10 px-3 py-1 text-xs font-black uppercase tracking-[0.12em] text-teal-100 ring-1 ring-teal-300/20">
              <Route size={14} />
              Torre de controle
            </p>
            <h2 className="mt-5 max-w-3xl text-3xl font-black leading-tight sm:text-4xl">
              Agendamentos criticos, proximas entregas e fila de aprovacao no mesmo painel.
            </h2>
          </div>
          <div className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10">
            <p className="text-sm font-bold text-zinc-400">Pendencias agora</p>
            <strong className="mt-2 block text-5xl font-black text-teal-200">{data?.totals.pending ?? 0}</strong>
            <p className="mt-2 text-sm font-semibold text-zinc-300">Solicitacoes esperando acao operacional.</p>
          </div>
        </div>
      </section>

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

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel className="overflow-hidden">
          <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">Ultimas solicitacoes</h2>
              <p className="text-sm font-semibold text-zinc-500">Fila recente de entrada</p>
            </div>
            <Clock size={20} className="text-amber-600" />
          </header>
          <div className="grid gap-3 p-4">
            {(data?.latest_requests ?? []).map((schedule) => (
              <article key={schedule.id} className="grid gap-3 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-black text-zinc-950">{schedule.supplier_name}</p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-semibold text-zinc-500">
                    Pedido {schedule.order_number}
                    <ArrowRight size={14} />
                    {schedule.cargo_type}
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
          <header className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
            <div>
              <h2 className="text-lg font-black text-zinc-950">Proximas entregas</h2>
              <p className="text-sm font-semibold text-zinc-500">Agenda operacional por chegada</p>
            </div>
            <Truck size={20} className="text-teal-700" />
          </header>
          <div className="grid gap-3 p-4">
            {(data?.next_deliveries ?? []).map((schedule) => (
              <article key={schedule.id} className="grid gap-3 rounded-2xl bg-white p-4 ring-1 ring-zinc-200 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
                    {schedule.requested_time}
                  </span>
                  <div>
                    <p className="font-black text-zinc-950">{schedule.supplier_name}</p>
                    <p className="text-sm font-semibold text-zinc-500">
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
