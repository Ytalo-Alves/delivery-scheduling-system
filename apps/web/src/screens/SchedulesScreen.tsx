import {
  Check,
  ChevronDown,
  ClipboardList,
  Clock3,
  Filter,
  Package,
  RefreshCcw,
  Search,
  Send,
  Truck,
  X,
  XCircle
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, Select, StatCard, StatusBadge, Textarea } from '../components/ui';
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
      past: schedules.filter((item) => item.requested_date < today).length
    };
  }, [schedules]);

  return (
    <div className="grid gap-6">
      <Panel className="p-5">
        <header className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <ClipboardList size={22} />
            </span>
            <div>
              <h2 className="text-xl font-black text-zinc-950">Central de agendamentos</h2>
              <p className="text-sm font-semibold text-zinc-500">
                Hoje: {summary.today} · Futuros: {summary.future} · Anteriores: {summary.past}
              </p>
            </div>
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

        <div className={`${filtersOpen ? 'grid' : 'hidden'} gap-3 md:grid md:grid-cols-2 xl:grid-cols-6`}>
          <Field label="Status">
            <Select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
              <option value="">Todos</option>
              {statusOptions.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Cliente ID">
            <Input value={filters.client_id} onChange={(event) => setFilters({ ...filters, client_id: event.target.value })} />
          </Field>
          <Field label="Fornecedor">
            <Input value={filters.supplier_name} onChange={(event) => setFilters({ ...filters, supplier_name: event.target.value })} />
          </Field>
          <Field label="Pedido">
            <Input value={filters.order_number} onChange={(event) => setFilters({ ...filters, order_number: event.target.value })} />
          </Field>
          <Field label="Data">
            <Input type="date" value={filters.date} onChange={(event) => setFilters({ ...filters, date: event.target.value })} />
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

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard label="Hoje" value={summary.today} icon={<Clock3 size={22} />} tone="teal" hint="Entregas com janela para hoje" />
        <StatCard label="Futuros" value={summary.future} icon={<Truck size={22} />} tone="indigo" hint="Proximas janelas abertas" />
        <StatCard label="Anteriores" value={summary.past} icon={<Package size={22} />} tone="zinc" hint="Historico no periodo atual" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <Panel className="overflow-hidden">
          {loading ? (
            <LoadingState label="Carregando agendamentos..." />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Data</th>
                    <th className="px-5 py-3">Fornecedor</th>
                    <th className="px-5 py-3">Pedido</th>
                    <th className="px-5 py-3">Carga</th>
                    <th className="px-5 py-3">Volumes</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Acoes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {schedules.map((schedule) => (
                    <tr key={schedule.id} className="align-top transition hover:bg-zinc-50/80">
                      <td className="px-5 py-4 font-bold text-zinc-700">
                        {formatDate(schedule.requested_date)}<br />
                        <span className="text-xs font-black text-teal-700">{schedule.requested_time}</span>
                      </td>
                      <td className="px-5 py-4 font-black text-zinc-950">{schedule.supplier_name}</td>
                      <td className="px-5 py-4 text-zinc-600">{schedule.order_number}</td>
                      <td className="px-5 py-4 text-zinc-600">{schedule.cargo_type}</td>
                      <td className="px-5 py-4 text-zinc-600">{schedule.quantity_volumes}</td>
                      <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button type="button" variant="secondary" onClick={() => loadDetails(schedule)}>
                            Detalhes
                          </Button>
                          {canManage ? (
                            <>
                              <Button type="button" variant="secondary" icon={<Check size={16} />} onClick={() => setAction({ type: 'approve', schedule })}>Aprovar</Button>
                              <Button type="button" variant="secondary" icon={<X size={16} />} onClick={() => setAction({ type: 'reject', schedule })}>Recusar</Button>
                              <Button type="button" variant="secondary" icon={<RefreshCcw size={16} />} onClick={() => setAction({ type: 'reschedule', schedule })}>Remarcar</Button>
                              <Button type="button" variant="danger" icon={<XCircle size={16} />} onClick={() => setAction({ type: 'cancel', schedule })}>Cancelar</Button>
                            </>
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
                <EmptyState title="Nenhum agendamento encontrado" description="Ajuste os filtros ou limpe a busca para ampliar o resultado." icon={<Search size={22} />} />
              ) : null}
            </>
          )}
        </Panel>

        <ScheduleDetails
          schedule={selected}
          canManage={canManage}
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
    <article className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-black text-zinc-950">{schedule.supplier_name}</p>
          <p className="mt-1 text-sm font-semibold text-zinc-500">Pedido {schedule.order_number}</p>
        </div>
        <StatusBadge status={schedule.status} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <InfoPill label="Data" value={`${formatDate(schedule.requested_date)} ${schedule.requested_time}`} />
        <InfoPill label="Carga" value={schedule.cargo_type} />
        <InfoPill label="Movimento" value={schedule.load_type} />
        <InfoPill label="Volumes" value={schedule.quantity_volumes} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={onDetails}>
          Detalhes
        </Button>
        {canManage ? (
          <>
            <Button type="button" variant="quiet" icon={<Check size={16} />} onClick={() => onAction({ type: 'approve', schedule })}>Aprovar</Button>
            <Button type="button" variant="quiet" icon={<RefreshCcw size={16} />} onClick={() => onAction({ type: 'reschedule', schedule })}>Remarcar</Button>
          </>
        ) : null}
      </div>
    </article>
  );
}

function InfoPill({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
      <p className="text-[11px] font-black uppercase tracking-[0.08em] text-zinc-500">{label}</p>
      <p className="mt-1 break-words text-sm font-bold text-zinc-800">{value}</p>
    </div>
  );
}

function ScheduleDetails({
  schedule,
  canManage,
  onNotify
}: {
  schedule: Schedule | null;
  canManage: boolean;
  onNotify: (schedule: Schedule) => void;
}) {
  if (!schedule) {
    return (
      <Panel className="p-5">
        <EmptyState
          title="Selecione um agendamento"
          description="Os dados operacionais, historico e acoes contextuais aparecem aqui."
          icon={<ClipboardList size={22} />}
        />
      </Panel>
    );
  }

  return (
    <Panel className="p-5 xl:sticky xl:top-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.12em] text-teal-700">Painel do agendamento</p>
          <h3 className="mt-2 text-xl font-black text-zinc-950">{schedule.supplier_name}</h3>
          <p className="text-sm font-semibold text-zinc-500">Pedido {schedule.order_number}</p>
        </div>
        <StatusBadge status={schedule.status} />
      </div>
      <div className="mb-4 rounded-2xl bg-zinc-950 p-4 text-white">
        <p className="flex items-center gap-2 text-sm font-bold text-zinc-300">
          <Clock3 size={16} />
          Janela solicitada
        </p>
        <p className="mt-2 text-2xl font-black">{formatDate(schedule.requested_date)} as {schedule.requested_time}</p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-1">
        <InfoBlock label="Carga" value={`${schedule.cargo_type} · ${schedule.load_type}`} />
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
        <Button type="button" variant="secondary" className="mt-4 w-full" icon={<Send size={16} />} onClick={() => onNotify(schedule)}>
          Notificar cliente
        </Button>
      ) : null}
      {schedule.histories?.length ? (
        <div className="mt-5">
          <h4 className="mb-3 text-sm font-black text-zinc-950">Timeline operacional</h4>
          <div className="relative grid gap-3 before:absolute before:bottom-3 before:left-3 before:top-3 before:w-px before:bg-zinc-200">
            {schedule.histories.map((history) => (
              <div key={history.id} className="relative pl-8 text-sm">
                <span className="absolute left-1 top-1.5 h-4 w-4 rounded-full bg-teal-500 ring-4 ring-teal-50" />
                <div className="rounded-xl border border-zinc-200 bg-white p-3">
                  <p className="font-black text-zinc-800">{history.action}</p>
                  <p className="text-xs font-semibold text-zinc-500">{formatDateTime(history.created_at)}</p>
                  {history.notes ? <p className="mt-1 text-zinc-600">{history.notes}</p> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Panel>
  );
}

function InfoBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200">
      <dt className="text-xs font-black uppercase tracking-[0.08em] text-zinc-500">{label}</dt>
      <dd className="mt-1 break-words font-bold text-zinc-800">{value}</dd>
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
        <p className="-mt-2 text-sm font-semibold text-zinc-500">Pedido {action.schedule.order_number}</p>
        <div className="mt-4 rounded-2xl bg-zinc-50 p-4 ring-1 ring-zinc-200">
          <p className="font-black text-zinc-950">{action.schedule.supplier_name}</p>
          <p className="mt-1 text-sm font-semibold text-zinc-500">
            {formatDate(action.schedule.requested_date)} as {action.schedule.requested_time}
          </p>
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
            <p className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
              Confirmar aprovacao deste agendamento?
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Voltar</Button>
          <Button type="button" variant={action.type === 'cancel' ? 'danger' : 'primary'} disabled={disabled} onClick={submit}>
            {loading ? 'Processando...' : 'Confirmar'}
          </Button>
        </div>
    </Modal>
  );
}
