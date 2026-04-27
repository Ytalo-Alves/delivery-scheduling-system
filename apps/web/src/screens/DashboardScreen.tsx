import { CalendarDays, ClipboardList, Clock, PackageCheck, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import { Panel, StatusBadge } from '../components/ui';
import type { DashboardData } from '../types';
import { formatDate } from '../utils';

const cards = [
  { key: 'today', label: 'Hoje', icon: CalendarDays, tone: 'text-teal-700 bg-teal-50' },
  { key: 'pending', label: 'Pendentes', icon: Clock, tone: 'text-amber-700 bg-amber-50' },
  { key: 'approved', label: 'Aprovados', icon: PackageCheck, tone: 'text-emerald-700 bg-emerald-50' },
  { key: 'canceled', label: 'Cancelados', icon: XCircle, tone: 'text-rose-700 bg-rose-50' },
  { key: 'future', label: 'Futuros', icon: ClipboardList, tone: 'text-indigo-700 bg-indigo-50' }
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
    return <Panel className="p-6 text-sm font-semibold text-zinc-600">Carregando dashboard...</Panel>;
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Panel key={card.key} className="p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-zinc-500">{card.label}</p>
                  <strong className="mt-2 block text-3xl text-zinc-950">
                    {data?.totals[card.key] ?? 0}
                  </strong>
                </div>
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-md ${card.tone}`}>
                  <Icon size={22} />
                </span>
              </div>
            </Panel>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel>
          <header className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-lg font-bold text-zinc-950">Ultimas solicitacoes</h2>
          </header>
          <div className="divide-y divide-zinc-100">
            {(data?.latest_requests ?? []).map((schedule) => (
              <div key={schedule.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-bold text-zinc-950">{schedule.supplier_name}</p>
                  <p className="text-sm text-zinc-500">Pedido {schedule.order_number}</p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
            ))}
            {data?.latest_requests.length === 0 ? (
              <p className="px-5 py-8 text-sm font-semibold text-zinc-500">Nenhuma solicitacao encontrada.</p>
            ) : null}
          </div>
        </Panel>

        <Panel>
          <header className="border-b border-zinc-200 px-5 py-4">
            <h2 className="text-lg font-bold text-zinc-950">Proximas entregas</h2>
          </header>
          <div className="divide-y divide-zinc-100">
            {(data?.next_deliveries ?? []).map((schedule) => (
              <div key={schedule.id} className="grid gap-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="font-bold text-zinc-950">{schedule.supplier_name}</p>
                  <p className="text-sm text-zinc-500">
                    {formatDate(schedule.requested_date)} as {schedule.requested_time}
                  </p>
                </div>
                <StatusBadge status={schedule.status} />
              </div>
            ))}
            {data?.next_deliveries.length === 0 ? (
              <p className="px-5 py-8 text-sm font-semibold text-zinc-500">Nenhuma entrega futura encontrada.</p>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
