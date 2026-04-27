import { CalendarDays, Clock3, Package } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { EmptyState, LoadingState, Panel, StatusBadge } from '../components/ui';
import type { Schedule } from '../types';
import { formatDate } from '../utils';

export function CalendarScreen({ onError }: { onError: (message: string) => void }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<Schedule[]>('/schedules')
      .then((response) => setSchedules(response.data))
      .catch((error) => onError(getApiError(error)))
      .finally(() => setLoading(false));
  }, [onError]);

  const grouped = useMemo(() => {
    return schedules.reduce<Record<string, Schedule[]>>((acc, schedule) => {
      acc[schedule.requested_date] = acc[schedule.requested_date] ?? [];
      acc[schedule.requested_date].push(schedule);
      return acc;
    }, {});
  }, [schedules]);

  const dates = Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b));

  return (
    <Panel className="overflow-hidden">
      <header className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <CalendarDays size={22} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-950">Agenda de entregas</h2>
            <p className="text-sm text-slate-500">Visao por data, horario, status e fornecedor.</p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
          {schedules.length} agendamentos
        </span>
      </header>
      {loading ? (
        <LoadingState label="Carregando calendario..." />
      ) : (
        <div className="grid gap-4 p-5 lg:grid-cols-2 xl:grid-cols-3">
          {dates.map(([date, items]) => (
            <section key={date} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
                <h3 className="font-semibold text-slate-950">{formatDate(date)}</h3>
                <span className="text-xs font-medium text-slate-500">{items.length} entregas</span>
              </header>
              <div className="grid gap-3 p-4">
                {items.map((schedule) => (
                  <article key={schedule.id} className="rounded-lg bg-white p-4 ring-1 ring-slate-200">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 font-medium text-slate-950">
                          <Clock3 size={16} className="text-blue-600" />
                          {schedule.requested_time}
                        </p>
                        <p className="mt-2 truncate text-sm font-medium text-slate-800">{schedule.supplier_name}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <Package size={14} />
                          Pedido {schedule.order_number}
                        </p>
                      </div>
                      <StatusBadge status={schedule.status} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {schedules.length === 0 ? <EmptyState title="Agenda sem entregas" description="Nenhum agendamento retornado pela API para exibir no calendario." /> : null}
        </div>
      )}
    </Panel>
  );
}
