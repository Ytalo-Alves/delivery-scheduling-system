import { CalendarDays } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { Panel, StatusBadge } from '../components/ui';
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

  return (
    <Panel>
      <header className="flex items-center gap-3 border-b border-zinc-200 px-5 py-4">
        <CalendarDays size={22} className="text-teal-700" />
        <h2 className="text-xl font-bold text-zinc-950">Calendario de entregas</h2>
      </header>
      {loading ? (
        <p className="p-5 text-sm font-semibold text-zinc-500">Carregando calendario...</p>
      ) : (
        <div className="grid gap-4 p-5 lg:grid-cols-2 xl:grid-cols-3">
          {Object.entries(grouped).map(([date, items]) => (
            <section key={date} className="rounded-lg border border-zinc-200 bg-zinc-50">
              <header className="border-b border-zinc-200 px-4 py-3">
                <h3 className="font-bold text-zinc-950">{formatDate(date)}</h3>
              </header>
              <div className="grid gap-3 p-4">
                {items.map((schedule) => (
                  <article key={schedule.id} className="rounded-md bg-white p-4 ring-1 ring-zinc-200">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-zinc-950">{schedule.requested_time}</p>
                        <p className="mt-1 text-sm font-semibold text-zinc-700">{schedule.supplier_name}</p>
                        <p className="text-xs font-semibold text-zinc-500">Pedido {schedule.order_number}</p>
                      </div>
                      <StatusBadge status={schedule.status} />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {schedules.length === 0 ? (
            <p className="text-sm font-semibold text-zinc-500">Nenhum agendamento encontrado.</p>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
