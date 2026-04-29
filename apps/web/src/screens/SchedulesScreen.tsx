import {
  ArrowRight,
  CalendarClock,
  Check,
  ClipboardList,
  Clock3,
  MoreHorizontal,
  PackageOpen,
  RefreshCcw,
  Search,
  Send,
  X,
  XCircle
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getApiError } from '../api';
import {
  ActiveFilters,
  Button,
  EmptyState,
  Field,
  FilterButton,
  FilterDrawer,
  Input,
  LoadingState,
  Modal,
  Panel,
  Select,
  StatusBadge,
  Textarea
} from '../components/ui';
import type { Role, Schedule } from '../types';
import { canManageSchedules, formatDate, formatDateTime, statusOptions } from '../utils';

type Filters = {
  status: string;
  client_id: string;
  supplier_name: string;
  order_number: string;
  date: string;
  start_date: string;
  end_date: string;
};

type ActionState =
  | { type: 'approve'; schedule: Schedule }
  | { type: 'reject'; schedule: Schedule }
  | { type: 'cancel'; schedule: Schedule }
  | { type: 'reschedule'; schedule: Schedule }
  | { type: 'notify'; schedule: Schedule }
  | null;

const emptyFilters: Filters = {
  status: '',
  client_id: '',
  supplier_name: '',
  order_number: '',
  date: '',
  start_date: '',
  end_date: ''
};

function cleanFilters(filters: Filters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
}

function previousDay(date: string) {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() - 1);
  return value.toISOString().slice(0, 10);
}

export function SchedulesScreen({
  role,
  onSuccess,
  onError
}: {
  role: Role;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [draftFilters, setDraftFilters] = useState<Filters>(emptyFilters);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selected, setSelected] = useState<Schedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<ActionState>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const canManage = canManageSchedules(role);

  async function load(nextFilters = filters) {
    setLoading(true);
    try {
      const response = await api.get<Schedule[]>('/schedules', { params: cleanFilters(nextFilters) });
      setSchedules(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  async function loadDetails(schedule: Schedule) {
    try {
      const response = await api.get<Schedule>(`/schedules/${schedule.id}`);
      setSelected(response.data);
    } catch (error) {
      onError(getApiError(error));
    }
  }

  useEffect(() => {
    load(emptyFilters);
  }, []);

  const activeFilters = useMemo(() => buildActiveFilters(filters), [filters]);
  const activeCount = activeFilters.length;

  const summary = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      today: schedules.filter((item) => item.requested_date === today).length,
      future: schedules.filter((item) => item.requested_date > today).length,
      past: schedules.filter((item) => item.requested_date < today).length,
      pending: schedules.filter((item) => item.status === 'PENDING').length
    };
  }, [schedules]);

  async function applyFilters(nextFilters: Filters) {
    setFilters(nextFilters);
    setDraftFilters(nextFilters);
    setFiltersOpen(false);
    await load(nextFilters);
  }

  async function updateSearch(value: string) {
    const nextFilters = { ...filters, supplier_name: value };
    setFilters(nextFilters);
    setDraftFilters(nextFilters);
    await load(nextFilters);
  }

  async function clearFilters() {
    setFilters(emptyFilters);
    setDraftFilters(emptyFilters);
    await load(emptyFilters);
  }

  async function removeFilter(key: string) {
    const nextFilters = { ...filters, [key]: '' };
    setFilters(nextFilters);
    setDraftFilters(nextFilters);
    await load(nextFilters);
  }

  return (
    <div className="grid gap-5">
      <section className="grid gap-3 md:grid-cols-4">
        <Metric label="Hoje" value={summary.today} icon={<CalendarClock size={17} />} />
        <Metric label="Pendentes" value={summary.pending} icon={<Clock3 size={17} />} accent="amber" />
        <Metric label="Futuros" value={summary.future} icon={<ArrowRight size={17} />} />
        <Metric label="Anteriores" value={summary.past} icon={<ClipboardList size={17} />} />
      </section>

      <Panel className="overflow-hidden">
        <header className="grid gap-4 border-b border-slate-200 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Agendamentos</h2>
            <p className="text-sm text-slate-500">Lista operacional com detalhes e ações sob demanda.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 sm:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                className="pl-9"
                placeholder="Buscar fornecedor..."
                value={filters.supplier_name}
                onChange={(event) => updateSearch(event.target.value)}
              />
            </div>
            <FilterButton
              activeCount={activeCount}
              onClick={() => {
                setDraftFilters(filters);
                setFiltersOpen(true);
              }}
              label="Filtrar agendamentos"
            />
          </div>
          <div className="lg:col-span-2">
            <ActiveFilters filters={activeFilters} onRemove={removeFilter} onClear={clearFilters} />
          </div>
        </header>

        {loading ? (
          <LoadingState label="Carregando agendamentos..." />
        ) : (
          <>
            <div className="hidden md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Fornecedor</th>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Horário</th>
                    <th className="px-5 py-3">Doca</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedules.map((schedule) => (
                    <tr
                      key={schedule.id}
                      className="cursor-pointer bg-white transition hover:bg-slate-50"
                      onClick={() => loadDetails(schedule)}
                    >
                      <td className="px-5 py-4">
                        <p className="max-w-[280px] truncate font-semibold text-slate-950">{schedule.supplier_name}</p>
                        <p className="mt-1 text-xs text-slate-500">Pedido {schedule.order_number}</p>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">{formatDate(schedule.requested_date)}</td>
                      <td className="px-5 py-4 text-slate-600">{schedule.requested_time}</td>
                      <td className="px-5 py-4 text-slate-500">A definir</td>
                      <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
                      <td className="px-5 py-4 text-right">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 ring-1 ring-slate-200">
                          <MoreHorizontal size={17} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 p-4 md:hidden">
              {schedules.map((schedule) => (
                <ScheduleMobileCard key={schedule.id} schedule={schedule} onDetails={() => loadDetails(schedule)} />
              ))}
            </div>

            {schedules.length === 0 ? (
              <EmptyState
                title="Nenhum agendamento encontrado"
                description="Ajuste os filtros ou crie um novo agendamento."
                icon={<PackageOpen size={22} />}
              />
            ) : null}
          </>
        )}
      </Panel>

      {filtersOpen ? (
        <FilterDrawer
          title="Filtrar agendamentos"
          description="Aplique somente os critérios necessários para manter a lista focada."
          loading={loading}
          onClose={() => setFiltersOpen(false)}
          onClear={() => setDraftFilters(emptyFilters)}
          onApply={() => applyFilters(draftFilters)}
        >
          <Field label="Status">
            <Select value={draftFilters.status} onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}>
              <option value="">Todos</option>
              {statusOptions.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Data exata">
            <Input type="date" value={draftFilters.date} onChange={(event) => setDraftFilters({ ...draftFilters, date: event.target.value })} />
          </Field>
          <Field label="Pedido">
            <Input value={draftFilters.order_number} onChange={(event) => setDraftFilters({ ...draftFilters, order_number: event.target.value })} />
          </Field>
          <Field label="Cliente">
            <Input value={draftFilters.client_id} onChange={(event) => setDraftFilters({ ...draftFilters, client_id: event.target.value })} />
          </Field>
          <Field label="Data inicial">
            <Input type="date" value={draftFilters.start_date} onChange={(event) => setDraftFilters({ ...draftFilters, start_date: event.target.value })} />
          </Field>
          <Field label="Data final">
            <Input type="date" value={draftFilters.end_date} onChange={(event) => setDraftFilters({ ...draftFilters, end_date: event.target.value })} />
          </Field>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => setDraftFilters({ ...emptyFilters, date: new Date().toISOString().slice(0, 10) })}>
              Hoje
            </Button>
            <Button type="button" variant="secondary" onClick={() => setDraftFilters({ ...emptyFilters, start_date: new Date().toISOString().slice(0, 10) })}>
              Futuros
            </Button>
            <Button type="button" variant="secondary" onClick={() => setDraftFilters({ ...emptyFilters, end_date: previousDay(new Date().toISOString().slice(0, 10)) })}>
              Anteriores
            </Button>
          </div>
        </FilterDrawer>
      ) : null}

      {selected ? (
        <ScheduleDetailsModal
          schedule={selected}
          canManage={canManage}
          onClose={() => setSelected(null)}
          onAction={setAction}
          onNotify={(schedule) => setAction({ type: 'notify', schedule })}
        />
      ) : null}

      {action ? (
        <ActionDialog
          action={action}
          onClose={() => setAction(null)}
          onSuccess={async (message) => {
            onSuccess(message);
            setAction(null);
            await load();
            if (selected) await loadDetails(selected);
          }}
          onError={onError}
        />
      ) : null}
    </div>
  );
}

function buildActiveFilters(filters: Filters) {
  const labels: Record<keyof Filters, string> = {
    status: 'Status',
    client_id: 'Cliente',
    supplier_name: 'Fornecedor',
    order_number: 'Pedido',
    date: 'Data',
    start_date: 'Início',
    end_date: 'Fim'
  };

  return Object.entries(filters)
    .filter(([, value]) => value)
    .map(([key, value]) => ({ key, label: labels[key as keyof Filters], value }));
}

function ScheduleMobileCard({ schedule, onDetails }: { schedule: Schedule; onDetails: () => void }) {
  return (
    <button
      type="button"
      className="rounded-2xl bg-white p-4 text-left shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-slate-200 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-blue-100"
      onClick={onDetails}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-950">{schedule.supplier_name}</p>
          <p className="mt-1 text-sm text-slate-500">{formatDate(schedule.requested_date)} às {schedule.requested_time}</p>
        </div>
        <StatusBadge status={schedule.status} />
      </div>
      <p className="mt-3 text-sm text-slate-500">Doca: A definir</p>
    </button>
  );
}

function Metric({
  label,
  value,
  icon,
  accent = 'slate'
}: {
  label: string;
  value: number;
  icon: ReactNode;
  accent?: 'slate' | 'amber';
}) {
  return (
    <Panel className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className={`mt-1 text-2xl font-semibold ${accent === 'amber' ? 'text-amber-700' : 'text-slate-950'}`}>
            {value}
          </p>
        </div>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${accent === 'amber' ? 'bg-amber-50 text-amber-700 ring-amber-100' : 'bg-slate-100 text-slate-500 ring-slate-200'} ring-1`}>
          {icon}
        </span>
      </div>
    </Panel>
  );
}

function InfoPill({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-800">{value}</p>
    </div>
  );
}

function ScheduleDetailsModal({
  schedule,
  canManage,
  onClose,
  onAction,
  onNotify
}: {
  schedule: Schedule;
  canManage: boolean;
  onClose: () => void;
  onAction: (action: Exclude<ActionState, null>) => void;
  onNotify: (schedule: Schedule) => void;
}) {
  return (
    <Modal title="Detalhes do agendamento" onClose={onClose} size="lg">
      <div className="grid gap-5">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Fornecedor</p>
              <h3 className="mt-1 text-xl font-semibold text-slate-950">{schedule.supplier_name}</h3>
              <p className="mt-1 text-sm text-slate-500">Pedido {schedule.order_number}</p>
            </div>
            <StatusBadge status={schedule.status} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <InfoPill label="Data" value={formatDate(schedule.requested_date)} />
            <InfoPill label="Horário" value={schedule.requested_time} />
            <InfoPill label="Doca" value="A definir" />
          </div>
        </div>

        <section>
          <h4 className="mb-3 text-sm font-semibold text-slate-950">Dados da entrega</h4>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <InfoBlock label="Tipo de carga" value={schedule.cargo_type} />
            <InfoBlock label="Movimentação" value={schedule.load_type} />
            <InfoBlock label="Volumes" value={schedule.quantity_volumes} />
            <InfoBlock label="Itens" value={schedule.quantity_items} />
            <InfoBlock label="Nota fiscal" value={schedule.invoice_file_url} />
            <InfoBlock label="Cliente" value={schedule.client_id} />
            {schedule.rejection_reason ? <InfoBlock label="Motivo da recusa" value={schedule.rejection_reason} /> : null}
            {schedule.cancellation_reason ? <InfoBlock label="Motivo do cancelamento" value={schedule.cancellation_reason} /> : null}
            {schedule.rescheduled_from_date ? (
              <InfoBlock label="Remarcado de" value={`${formatDate(schedule.rescheduled_from_date)} ${schedule.rescheduled_from_time ?? ''}`} />
            ) : null}
          </dl>
        </section>

        {schedule.histories?.length ? (
          <details className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-950">Histórico do agendamento</summary>
            <div className="mt-4 grid gap-3">
              {schedule.histories.map((history) => (
                <div key={history.id} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                  <p className="font-medium text-slate-800">{history.action}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(history.created_at)}</p>
                  {history.notes ? <p className="mt-1 text-sm text-slate-600">{history.notes}</p> : null}
                </div>
              ))}
            </div>
          </details>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-between">
          <Button type="button" variant="secondary" onClick={onClose}>Fechar</Button>
          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" icon={<Send size={16} />} onClick={() => onNotify(schedule)}>
                Notificar
              </Button>
              <Button type="button" variant="secondary" icon={<RefreshCcw size={16} />} onClick={() => onAction({ type: 'reschedule', schedule })}>
                Reagendar
              </Button>
              <Button type="button" icon={<Check size={16} />} onClick={() => onAction({ type: 'approve', schedule })}>
                Confirmar
              </Button>
              <Button type="button" variant="danger" icon={<XCircle size={16} />} onClick={() => onAction({ type: 'cancel', schedule })}>
                Cancelar
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

function InfoBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <dt className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">{label}</dt>
      <dd className="mt-1 break-words font-medium text-slate-800">{value}</dd>
    </div>
  );
}

function ActionDialog({
  action,
  onClose,
  onSuccess,
  onError
}: {
  action: Exclude<ActionState, null>;
  onClose: () => void;
  onSuccess: (message: string) => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(action.schedule.requested_date);
  const [time, setTime] = useState(action.schedule.requested_time);
  const [loading, setLoading] = useState(false);

  const title = {
    approve: 'Confirmar agendamento',
    reject: 'Recusar agendamento',
    cancel: 'Cancelar agendamento',
    reschedule: 'Reagendar',
    notify: 'Notificar cliente'
  }[action.type];

  async function submit() {
    setLoading(true);
    try {
      if (action.type === 'approve') {
        await api.patch(`/schedules/${action.schedule.id}/approve`, {});
        await onSuccess('Agendamento aprovado.');
      }
      if (action.type === 'reject') {
        await api.patch(`/schedules/${action.schedule.id}/reject`, { reason });
        await onSuccess('Agendamento recusado.');
      }
      if (action.type === 'cancel') {
        await api.patch(`/schedules/${action.schedule.id}/cancel`, { reason });
        await onSuccess('Agendamento cancelado.');
      }
      if (action.type === 'reschedule') {
        await api.patch(`/schedules/${action.schedule.id}/reschedule`, {
          requested_date: date,
          requested_time: time,
          notes: reason || undefined
        });
        await onSuccess('Agendamento remarcado.');
      }
      if (action.type === 'notify') {
        await api.post(`/notifications/schedules/${action.schedule.id}/send`, {
          message: reason || undefined
        });
        await onSuccess('Notificação enviada.');
      }
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  const needsReason = action.type === 'reject' || action.type === 'cancel';
  const disabled = loading || (needsReason && reason.trim().length < 3);

  return (
    <Modal title={title} onClose={onClose}>
      <div className="-mt-1 grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Pedido</p>
            <p className="mt-1 text-lg font-semibold text-slate-950">{action.schedule.order_number}</p>
          </div>
          <StatusBadge status={action.schedule.status} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <InfoPill label="Fornecedor" value={action.schedule.supplier_name} />
          <InfoPill label="Janela" value={`${formatDate(action.schedule.requested_date)} ${action.schedule.requested_time}`} />
          <InfoPill label="Carga" value={action.schedule.cargo_type} />
          <InfoPill label="Volumes" value={action.schedule.quantity_volumes} />
        </div>
      </div>

      <div className="mt-5 grid gap-4">
        {action.type === 'reschedule' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nova data">
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </Field>
            <Field label="Novo horário">
              <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </Field>
          </div>
        ) : null}
        {action.type !== 'approve' ? (
          <Field label={action.type === 'notify' ? 'Mensagem' : 'Motivo'}>
            <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        ) : (
          <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
            <p className="font-semibold text-emerald-900">Liberar esta entrega para a agenda?</p>
            <p className="mt-1 text-sm text-emerald-800">
              O status será alterado para confirmado e o agendamento sairá da fila de pendências.
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Voltar</Button>
        <Button type="button" variant={action.type === 'cancel' ? 'danger' : 'primary'} disabled={disabled} loading={loading} onClick={submit}>
          {action.type === 'approve' ? 'Confirmar agora' : 'Confirmar'}
        </Button>
      </div>
    </Modal>
  );
}
