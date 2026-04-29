import {
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  Filter,
  PackageOpen,
  RefreshCcw,
  Search,
  Send,
  SlidersHorizontal,
  X,
  XCircle
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, Select, StatusBadge, Textarea } from '../components/ui';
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
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selected, setSelected] = useState<Schedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<ActionState>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const canManage = canManageSchedules(role);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get<Schedule[]>('/schedules', { params: cleanFilters(filters) });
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
    load();
  }, []);

  const summary = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      today: schedules.filter((item) => item.requested_date === today).length,
      future: schedules.filter((item) => item.requested_date > today).length,
      past: schedules.filter((item) => item.requested_date < today).length,
      pending: schedules.filter((item) => item.status === 'PENDING').length
    };
  }, [schedules]);

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 md:grid-cols-4">
        <Metric label="Hoje" value={summary.today} icon={<CalendarClock size={18} />} />
        <Metric label="Pendentes" value={summary.pending} icon={<Clock3 size={18} />} accent="amber" />
        <Metric label="Futuros" value={summary.future} icon={<ArrowRight size={18} />} />
        <Metric label="Anteriores" value={summary.past} icon={<ClipboardList size={18} />} />
      </section>

      <Panel className="p-5">
        <header className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Filtros e busca</h2>
            <p className="mt-1 text-sm text-slate-500">Refine por fornecedor, status, pedido ou janela operacional.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFilters({ ...emptyFilters, date: new Date().toISOString().slice(0, 10) })}
            >
              Hoje
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFilters({ ...emptyFilters, start_date: new Date().toISOString().slice(0, 10) })}
            >
              Futuros
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFilters({ ...emptyFilters, end_date: previousDay(new Date().toISOString().slice(0, 10)) })}
            >
              Anteriores
            </Button>
            <Button
              type="button"
              variant="quiet"
              className="md:hidden"
              icon={<Filter size={17} />}
              onClick={() => setFiltersOpen((value) => !value)}
            >
              Filtros
              <ChevronDown size={16} className={filtersOpen ? 'rotate-180 transition' : 'transition'} />
            </Button>
          </div>
        </header>

        <div className={`${filtersOpen ? 'grid' : 'hidden'} gap-3 md:grid md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto]`}>
          <Field label="Buscar fornecedor">
            <Input placeholder="Nome do fornecedor" value={filters.supplier_name} onChange={(event) => setFilters({ ...filters, supplier_name: event.target.value })} />
          </Field>
          <Field label="Status">
            <Select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
              <option value="">Todos</option>
              {statusOptions.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Data">
            <Input type="date" value={filters.date} onChange={(event) => setFilters({ ...filters, date: event.target.value })} />
          </Field>
          <Field label="Pedido">
            <Input placeholder="Número do pedido" value={filters.order_number} onChange={(event) => setFilters({ ...filters, order_number: event.target.value })} />
          </Field>
          <Field label="Cliente">
            <Input placeholder="ID do cliente" value={filters.client_id} onChange={(event) => setFilters({ ...filters, client_id: event.target.value })} />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="button" onClick={load} disabled={loading} icon={<Search size={18} />}>
              Filtrar
            </Button>
            <Button type="button" variant="ghost" onClick={() => setFilters(emptyFilters)}>
              Limpar
            </Button>
          </div>
        </div>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel className="overflow-hidden">
          <header className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Lista de agendamentos</h2>
              <p className="text-sm text-slate-500">Selecione um registro para ver detalhes ou executar ações.</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
              <SlidersHorizontal size={14} />
              {schedules.length} registros
            </span>
          </header>
          {loading ? (
            <LoadingState label="Carregando agendamentos..." />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[980px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Fornecedor</th>
                      <th className="px-5 py-3">Data e horário</th>
                      <th className="px-5 py-3">Doca</th>
                      <th className="px-5 py-3">Tipo de carga</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Responsável</th>
                      <th className="px-5 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedules.map((schedule) => (
                      <tr
                        key={schedule.id}
                        className={`transition hover:bg-slate-50 ${selected?.id === schedule.id ? 'bg-blue-50/60' : 'bg-white'}`}
                      >
                        <td className="px-5 py-4">
                          <button type="button" className="max-w-[240px] text-left" onClick={() => loadDetails(schedule)}>
                            <span className="block truncate font-semibold text-slate-950">{schedule.supplier_name}</span>
                            <span className="mt-1 block text-xs text-slate-500">Pedido {schedule.order_number}</span>
                          </button>
                        </td>
                        <td className="px-5 py-4 font-medium text-slate-700">
                          {formatDate(schedule.requested_date)}
                          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{schedule.requested_time}</span>
                        </td>
                        <td className="px-5 py-4 text-slate-500">A definir</td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-slate-800">{schedule.cargo_type}</p>
                          <p className="mt-1 text-xs text-slate-500">{schedule.load_type} - {schedule.quantity_volumes} volumes</p>
                        </td>
                        <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
                        <td className="px-5 py-4 text-slate-500">{schedule.client_id}</td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => loadDetails(schedule)}>Detalhes</Button>
                            {canManage && schedule.status === 'PENDING' ? (
                              <Button type="button" icon={<Check size={16} />} onClick={() => setAction({ type: 'approve', schedule })}>
                                Confirmar
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 p-4 md:hidden">
                {schedules.map((schedule) => (
                  <ScheduleMobileCard
                    key={schedule.id}
                    schedule={schedule}
                    canManage={canManage}
                    onDetails={() => loadDetails(schedule)}
                    onAction={setAction}
                  />
                ))}
              </div>

              {schedules.length === 0 ? (
                <EmptyState title="Nenhum agendamento encontrado" description="Ajuste os filtros ou limpe a busca para ampliar o resultado." icon={<PackageOpen size={22} />} />
              ) : null}
            </>
          )}
        </Panel>

        <ScheduleDetails
          schedule={selected}
          canManage={canManage}
          onAction={setAction}
          onNotify={(schedule) => setAction({ type: 'notify', schedule })}
        />
      </div>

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

function ScheduleMobileCard({
  schedule,
  canManage,
  onDetails,
  onAction
}: {
  schedule: Schedule;
  canManage: boolean;
  onDetails: () => void;
  onAction: (action: Exclude<ActionState, null>) => void;
}) {
  return (
    <article className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.08)] ring-1 ring-slate-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-950">{schedule.supplier_name}</p>
          <p className="mt-1 text-sm text-slate-500">Pedido {schedule.order_number}</p>
        </div>
        <StatusBadge status={schedule.status} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <InfoPill label="Data" value={`${formatDate(schedule.requested_date)} ${schedule.requested_time}`} />
        <InfoPill label="Doca" value="A definir" />
        <InfoPill label="Carga" value={schedule.cargo_type} />
        <InfoPill label="Volumes" value={schedule.quantity_volumes} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={onDetails}>
          Detalhes
        </Button>
        {canManage ? (
          <>
            <Button type="button" variant="quiet" icon={<Check size={16} />} onClick={() => onAction({ type: 'approve', schedule })}>Confirmar</Button>
            <Button type="button" variant="quiet" icon={<RefreshCcw size={16} />} onClick={() => onAction({ type: 'reschedule', schedule })}>Remarcar</Button>
          </>
        ) : null}
      </div>
    </article>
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
    <Panel className="p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className={`mt-1 text-2xl font-semibold tracking-[-0.03em] ${accent === 'amber' ? 'text-amber-700' : 'text-slate-950'}`}>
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
    <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-800">{value}</p>
    </div>
  );
}

function ScheduleDetails({
  schedule,
  canManage,
  onAction,
  onNotify
}: {
  schedule: Schedule | null;
  canManage: boolean;
  onAction: (action: Exclude<ActionState, null>) => void;
  onNotify: (schedule: Schedule) => void;
}) {
  if (!schedule) {
    return (
      <Panel className="p-5 xl:sticky xl:top-24">
        <EmptyState
          title="Mesa de decisão vazia"
          description="Selecione um agendamento na fila para analisar dados, historico e acoes."
          icon={<ClipboardList size={22} />}
        />
      </Panel>
    );
  }

  return (
      <Panel className="overflow-hidden xl:sticky xl:top-24">
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-4">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">Mesa de decisão</p>
        <div className="mt-2 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-slate-950">{schedule.order_number}</h3>
            <p className="mt-1 text-sm text-slate-500">{schedule.supplier_name}</p>
          </div>
          <StatusBadge status={schedule.status} />
        </div>
      </div>

      <div className="p-5">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">Janela solicitada</p>
          <p className="mt-2 text-xl font-semibold text-slate-950">{formatDate(schedule.requested_date)} as {schedule.requested_time}</p>
        </div>
      </div>

      {canManage ? (
        <div className="mb-5 grid gap-2">
          <Button type="button" className="w-full" icon={<Check size={16} />} onClick={() => onAction({ type: 'approve', schedule })}>
            Confirmar entrega
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" icon={<RefreshCcw size={16} />} onClick={() => onAction({ type: 'reschedule', schedule })}>
              Remarcar
            </Button>
            <Button type="button" variant="secondary" icon={<X size={16} />} onClick={() => onAction({ type: 'reject', schedule })}>
              Recusar
            </Button>
          </div>
          <Button type="button" variant="ghost" className="w-full justify-center" icon={<Send size={16} />} onClick={() => onNotify(schedule)}>
            Notificar cliente
          </Button>
        </div>
      ) : null}

      <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-1">
        <InfoBlock label="Doca" value="A definir" />
        <InfoBlock label="Carga" value={`${schedule.cargo_type} - ${schedule.load_type}`} />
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
      {canManage ? (
        <Button type="button" variant="danger" className="mt-3 w-full" icon={<XCircle size={16} />} onClick={() => onAction({ type: 'cancel', schedule })}>
          Cancelar agendamento
        </Button>
      ) : null}
      {schedule.histories?.length ? (
        <div className="mt-5">
          <h4 className="mb-3 text-sm font-semibold text-slate-950">Historico</h4>
          <div className="relative grid gap-3 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-px before:bg-slate-200">
            {schedule.histories.map((history) => (
              <div key={history.id} className="relative pl-8 text-sm">
                <span className="absolute left-1 top-1.5 h-4 w-4 rounded-full bg-blue-500 ring-4 ring-blue-50" />
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <p className="font-medium text-slate-800">{history.action}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(history.created_at)}</p>
                  {history.notes ? <p className="mt-1 text-slate-600">{history.notes}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      </div>
    </Panel>
  );
}

function InfoBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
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
    approve: 'Aprovar agendamento',
    reject: 'Recusar agendamento',
    cancel: 'Cancelar agendamento',
    reschedule: 'Remarcar agendamento',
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
        await onSuccess('Notificacao enviada.');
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
              <Field label="Novo horario">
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
                O status sera alterado para aprovado e o agendamento sairá da fila de pendencias.
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Voltar</Button>
          <Button type="button" variant={action.type === 'cancel' ? 'danger' : 'primary'} disabled={disabled} loading={loading} onClick={submit}>
            {action.type === 'approve' ? 'Aprovar agora' : 'Confirmar'}
          </Button>
        </div>
    </Modal>
  );
}
