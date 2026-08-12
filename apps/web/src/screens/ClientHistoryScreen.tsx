import { AlertTriangle, CalendarClock, Clock3, Package, Search, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { EmptyState, Input, LoadingState, Modal, Panel, StatusBadge } from '../components/ui';
import type { Schedule } from '../types';
import { formatDate, formatDateTime } from '../utils';

export function ClientHistoryScreen({ onError }: { onError: (message: string) => void }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Schedule | null>(null);

  useEffect(() => {
    api
      .get<Schedule[]>('/schedules')
      .then((response) => setSchedules(response.data))
      .catch((error) => onError(getApiError(error)))
      .finally(() => setLoading(false));
  }, [onError]);

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return schedules;
    return schedules.filter((schedule) =>
      [schedule.supplier_name, schedule.order_number, schedule.cargo_type, schedule.status]
        .join(' ')
        .toLowerCase()
        .includes(value)
    );
  }, [query, schedules]);

  const totals = useMemo(() => {
    return {
      total: schedules.length,
      pending: schedules.filter((schedule) => schedule.status === 'PENDING').length,
      approved: schedules.filter((schedule) => schedule.status === 'APPROVED').length,
      noShow: schedules.filter((schedule) => schedule.status === 'NO_SHOW').length
    };
  }, [schedules]);

  return (
    <div className="grid gap-6">
      <Panel className="overflow-hidden">
        <div className="grid gap-4 px-5 py-4 xl:grid-cols-[1fr_auto] xl:items-center">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-400/25">
              <CalendarClock size={20} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-50">Histórico de solicitações</h2>
              <p className="mt-1 text-sm text-slate-500">Acompanhe os agendamentos que você solicitou e o status atual de cada entrega.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            <HistoryKpi label="Solicitações" value={totals.total} />
            <HistoryKpi label="Pendentes" value={totals.pending} />
            <HistoryKpi label="Confirmadas" value={totals.approved} />
            <HistoryKpi label="No-show" value={totals.noShow} />
          </div>
        </div>
        <div className="border-t border-slate-200 bg-slate-50 px-5 py-3">
          <div className="relative min-w-0 lg:w-[520px]">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input className="w-full pl-9" placeholder="Buscar pedido, fornecedor ou status" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <header className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Lista de solicitações</h2>
          <p className="mt-1 text-sm text-slate-500">Clique em uma solicitação para ver os detalhes.</p>
        </header>
        {loading ? (
          <LoadingState label="Carregando histórico..." />
        ) : filtered.length ? (
          <div className="divide-y divide-slate-200">
            {filtered.map((schedule) => (
              <button
                key={schedule.id}
                type="button"
                className="grid w-full gap-4 bg-white px-5 py-4 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100 md:grid-cols-[1fr_auto] md:items-center"
                onClick={() => setSelected(schedule)}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-950">{schedule.supplier_name}</p>
                    <StatusBadge status={schedule.status} />
                  </div>
                  <p className="mt-2 text-sm text-slate-500">
                    Pedido {schedule.order_number} · {schedule.cargo_type}
                  </p>
                </div>
                <div className="grid gap-2 text-sm text-slate-600 sm:grid-cols-3 md:min-w-[360px]">
                  <InfoChip label="Data" value={formatDate(schedule.requested_date)} />
                  <InfoChip label="Horário" value={schedule.requested_time} />
                  <InfoChip label="Doca" value={schedule.dock ?? 'A definir'} />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState title="Nenhuma solicitação encontrada" description="Quando você criar um agendamento, ele aparecerá aqui para acompanhamento." />
        )}
      </Panel>

      {selected ? (
        <Modal title="Detalhes da solicitação" onClose={() => setSelected(null)} size="lg">
          <div className="grid gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-cyan-300">Pedido {selected.order_number}</p>
                  <h3 className="mt-1 text-xl font-semibold text-slate-50">{selected.supplier_name}</h3>
                  <p className="mt-1 text-sm text-slate-500">Solicitado em {formatDateTime(selected.created_at)}</p>
                </div>
                <StatusBadge status={selected.status} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Detail label="Data" value={formatDate(selected.requested_date)} />
              <Detail label="Horário" value={selected.requested_time} />
              <Detail label="Carga" value={selected.cargo_type} icon={<Package size={15} />} />
              <Detail label="Movimentação" value={selected.load_type === 'BATIDA' ? 'Batida' : 'Paletizada'} />
              <Detail label="Volumes" value={selected.quantity_volumes} />
              <Detail label="Itens" value={selected.quantity_items} />
              <Detail label="Doca" value={selected.dock ?? 'A definir'} />
              <Detail label="Motorista" value={selected.driver_name ?? 'Aguardando'} icon={<Truck size={15} />} />
              <Detail label="Entrada na portaria" value={selected.checked_in_at ? formatDateTime(selected.checked_in_at) : 'Aguardando'} icon={<Clock3 size={15} />} />
              <Detail label="Nota fiscal" value={selected.invoice_file_url} />
            </div>

            {selected.status === 'NO_SHOW' ? (
              <div className="rounded-md border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
                <p className="flex items-center gap-2 font-semibold">
                  <AlertTriangle size={16} />
                  Ocorrência de no-show registrada
                </p>
                <p className="mt-2">
                  Não houve comparecimento ou movimentação pela portaria na data agendada. Esta ocorrência fica registrada como notificação/multa por não comparecimento.
                </p>
              </div>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function HistoryKpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm">
      <span className="text-slate-500">{label}</span>
      <strong className="text-slate-950">{value}</strong>
    </div>
  );
}

function InfoChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="rounded-md bg-slate-50 px-3 py-2 ring-1 ring-slate-200">
      <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</span>
      <span className="mt-1 block truncate font-medium text-slate-800">{value}</span>
    </span>
  );
}

function Detail({ label, value, icon }: { label: string; value: string | number; icon?: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-900 p-3 ring-1 ring-slate-800">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-1 flex items-center gap-2 break-words text-sm font-medium text-slate-200">
        {icon}
        {value}
      </p>
    </div>
  );
}
