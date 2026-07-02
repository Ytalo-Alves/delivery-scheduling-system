import { CalendarClock, Check, ChevronLeft, ChevronRight, Clock3, Download, RefreshCcw, Search, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, StatusBadge, Textarea } from '../components/ui';
import { getInvoiceDownloadHref, getInvoiceFileName } from '../invoiceFiles';
import { getDayCapacity, getDayTimeSlots, loadCalendarConfig, weekDays } from '../scheduleWindows';
import type { CalendarConfig } from '../scheduleWindows';
import type { Role, Schedule } from '../types';
import { canManageSchedules, formatDate, formatDateTime } from '../utils';

type ActionState =
  | { type: 'approve'; schedule: Schedule }
  | { type: 'reject'; schedule: Schedule }
  | { type: 'reschedule'; schedule: Schedule }
  | null;

type DateAvailability = {
  date: string;
  label: string;
  availableSlots: number;
};

type TimeAvailability = {
  time: string;
  remaining: number;
};

type CalendarDay = {
  key: string;
  date: Date;
  inMonth: boolean;
};

const availabilityHorizonDays = 45;
const blockingStatuses = new Set<Schedule['status']>(['PENDING', 'APPROVED', 'CHECKED_IN', 'RECEIVING', 'COMPLETED']);

export function SchedulesScreen({
  role,
  onSuccess,
  onError,
  onPendingChange
}: {
  role: Role;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
  onPendingChange?: () => void;
}) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selected, setSelected] = useState<Schedule | null>(null);
  const [action, setAction] = useState<ActionState>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const canManage = canManageSchedules(role);

  async function load() {
    setLoading(true);
    try {
      const response = await api.get<Schedule[]>('/schedules');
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

  const pendingRequests = useMemo(() => {
    const value = query.trim().toLowerCase();
    return schedules
      .filter((item) => item.status === 'PENDING' || item.status === 'RESCHEDULED')
      .filter((item) => {
        if (!value) return true;
        return [item.supplier_name, item.order_number, item.cargo_type].join(' ').toLowerCase().includes(value);
      })
      .sort((a, b) => {
        const dateSort = a.requested_date.localeCompare(b.requested_date);
        return dateSort !== 0 ? dateSort : a.requested_time.localeCompare(b.requested_time);
      });
  }, [query, schedules]);

  const nextRequest = pendingRequests[0];

  if (!canManage) {
    return <EmptyState title="Acesso indisponível" description="Seu perfil não possui permissão para validar solicitações." />;
  }

  return (
    <div className="grid gap-5">
      <Panel className="overflow-hidden border-amber-200">
        <header className="grid gap-4 border-b border-amber-200 bg-amber-50 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-amber-100 text-amber-800 ring-1 ring-amber-200">
              <Clock3 size={20} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-950">Solicitações para validar</h2>
              <p className="mt-1 text-sm text-slate-600">
                Confirme, recuse ou remarque as solicitações enviadas pelos clientes.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-900 ring-1 ring-amber-200">
              {pendingRequests.length} pendente(s)
            </span>
            {nextRequest ? (
              <span className="rounded-full bg-white px-3 py-1 text-sm text-slate-700 ring-1 ring-amber-200">
                Próxima: {formatDate(nextRequest.requested_date)} {nextRequest.requested_time}
              </span>
            ) : null}
          </div>
        </header>

        <div className="border-b border-slate-200 bg-white px-5 py-3">
          <div className="relative max-w-xl">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              className="w-full pl-9"
              placeholder="Buscar por fornecedor, pedido ou carga"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <LoadingState label="Carregando solicitações..." />
        ) : pendingRequests.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead>
                <tr>
                  <th className="px-5 py-3">Fornecedor / pedido</th>
                  <th className="px-5 py-3">Data sugerida</th>
                  <th className="px-5 py-3">Horário sugerido</th>
                  <th className="px-5 py-3">Carga</th>
                  <th className="px-5 py-3 text-right">Volumes</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pendingRequests.map((schedule) => (
                  <tr
                    key={schedule.id}
                    tabIndex={0}
                    role="button"
                    onClick={() => loadDetails(schedule)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        loadDetails(schedule);
                      }
                    }}
                    className="cursor-pointer transition hover:bg-sky-50 focus:bg-sky-50 focus:outline-none focus:ring-4 focus:ring-inset focus:ring-sky-100"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-950">{schedule.supplier_name}</p>
                      <p className="mt-1 text-xs text-slate-500">Pedido {schedule.order_number}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{formatDate(schedule.requested_date)}</td>
                    <td className="px-5 py-4 text-slate-700">{schedule.requested_time}</td>
                    <td className="px-5 py-4 text-slate-700">
                      {schedule.cargo_type}
                      <span className="block text-xs text-slate-500">{schedule.load_type === 'BATIDA' ? 'Batida' : 'Paletizada'}</span>
                    </td>
                    <td className="px-5 py-4 text-right font-semibold text-slate-800">{schedule.quantity_volumes}</td>
                    <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2" onClick={(event) => event.stopPropagation()}>
                        <Button type="button" icon={<Check size={16} />} onClick={() => setAction({ type: 'approve', schedule })}>
                          Confirmar
                        </Button>
                        <Button type="button" variant="secondary" icon={<RefreshCcw size={16} />} onClick={() => setAction({ type: 'reschedule', schedule })}>
                          Remarcar
                        </Button>
                        <Button type="button" variant="ghost" icon={<XCircle size={16} />} onClick={() => setAction({ type: 'reject', schedule })}>
                          Recusar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nenhuma solicitação pendente" description="Novas solicitações de cliente aparecerão aqui para validação." />
        )}
      </Panel>

      {selected ? <ScheduleDetailsModal schedule={selected} onClose={() => setSelected(null)} /> : null}

      {action ? (
        <ValidationDialog
          action={action}
          schedules={schedules}
          onClose={() => setAction(null)}
          onSuccess={async (message) => {
            onSuccess(message);
            setAction(null);
            await load();
            onPendingChange?.();
          }}
          onError={onError}
        />
      ) : null}
    </div>
  );
}

function ScheduleDetailsModal({ schedule, onClose }: { schedule: Schedule; onClose: () => void }) {
  const invoiceHref = getInvoiceDownloadHref(schedule.invoice_file_url);
  const invoiceFileName = getInvoiceFileName(schedule.invoice_file_url);

  return (
    <Modal title="Dados da solicitação" onClose={onClose} size="lg">
      <div className="grid gap-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Pedido {schedule.order_number}</p>
              <h3 className="mt-1 text-xl font-semibold text-slate-950">{schedule.supplier_name}</h3>
              <p className="mt-1 text-sm text-slate-600">Solicitado em {formatDateTime(schedule.created_at)}</p>
            </div>
            <StatusBadge status={schedule.status} />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <InfoBlock label="Data sugerida" value={formatDate(schedule.requested_date)} />
          <InfoBlock label="Horário sugerido" value={schedule.requested_time} />
          <InfoBlock label="Carga" value={schedule.cargo_type} />
          <InfoBlock label="Movimentação" value={schedule.load_type === 'BATIDA' ? 'Batida' : 'Paletizada'} />
          <InfoBlock label="Volumes" value={schedule.quantity_volumes} />
          <InfoBlock label="Itens" value={schedule.quantity_items} />
          <InfoBlock label="Observação" value={schedule.gate_notes ?? '-'} />
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nota fiscal</p>
              <p className="mt-1 break-words text-sm font-medium text-slate-900">
                {invoiceFileName}
              </p>
              {!invoiceHref ? (
                <p className="mt-1 text-xs font-medium text-amber-700">
                  Arquivo indisponível para download. Solicite um novo envio da nota fiscal.
                </p>
              ) : null}
            </div>
            {invoiceHref ? (
              <a
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100"
                href={invoiceHref}
                download={invoiceFileName}
                target="_blank"
                rel="noreferrer"
              >
                <Download size={16} />
                Baixar nota
              </a>
            ) : (
              <span className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-400 ring-1 ring-slate-200">
                <Download size={16} />
                Indisponível
              </span>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function ValidationDialog({
  action,
  schedules,
  onClose,
  onSuccess,
  onError
}: {
  action: Exclude<ActionState, null>;
  schedules: Schedule[];
  onClose: () => void;
  onSuccess: (message: string) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(action.schedule.requested_date);
  const [time, setTime] = useState(action.schedule.requested_time);
  const [loading, setLoading] = useState(false);
  const [calendarConfig, setCalendarConfig] = useState<CalendarConfig>(() => loadCalendarConfig());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => startOfMonth(parseDateKey(action.schedule.requested_date)));

  const availableDates = useMemo(
    () => buildAvailableDates(calendarConfig, schedules, availabilityHorizonDays, action.schedule.id),
    [action.schedule.id, calendarConfig, schedules]
  );
  const availabilityByDate = useMemo(() => {
    return availableDates.reduce<Record<string, DateAvailability>>((acc, item) => {
      acc[item.date] = item;
      return acc;
    }, {});
  }, [availableDates]);
  const availableTimes = useMemo(
    () => (date ? getAvailableTimesForDate(date, calendarConfig, schedules, action.schedule.id) : []),
    [action.schedule.id, calendarConfig, date, schedules]
  );
  const selectedDayConfig = date ? calendarConfig[parseDateKey(date).getDay()] : null;

  useEffect(() => {
    const refreshCalendarConfig = () => setCalendarConfig(loadCalendarConfig());
    window.addEventListener('storage', refreshCalendarConfig);
    window.addEventListener('focus', refreshCalendarConfig);
    return () => {
      window.removeEventListener('storage', refreshCalendarConfig);
      window.removeEventListener('focus', refreshCalendarConfig);
    };
  }, []);

  useEffect(() => {
    if (action.type !== 'reschedule') return;

    if (date && !availableDates.some((item) => item.date === date)) {
      setDate('');
      setTime('');
      return;
    }

    if (time && !availableTimes.some((slot) => slot.time === time)) {
      setTime('');
    }
  }, [action.type, availableDates, availableTimes, date, time]);

  const title = {
    approve: 'Confirmar solicitação',
    reject: 'Recusar solicitação',
    reschedule: 'Remarcar solicitação'
  }[action.type];

  const disabled =
    loading ||
    (action.type === 'reject' && reason.trim().length < 3) ||
    (action.type === 'reschedule' && (!date || !time));

  async function submit() {
    setLoading(true);
    try {
      if (action.type === 'approve') {
        await api.patch(`/schedules/${action.schedule.id}/approve`, {});
        await onSuccess('Solicitação confirmada.');
      }
      if (action.type === 'reject') {
        await api.patch(`/schedules/${action.schedule.id}/reject`, { reason });
        await onSuccess('Solicitação recusada.');
      }
      if (action.type === 'reschedule') {
        await api.patch(`/schedules/${action.schedule.id}/reschedule`, {
          requested_date: date,
          requested_time: time,
          notes: reason || undefined
        });
        await onSuccess('Solicitação remarcada.');
      }
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="grid gap-4">
        <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
          <p className="font-semibold text-slate-950">{action.schedule.supplier_name}</p>
          <p className="mt-1 text-sm text-slate-600">
            Pedido {action.schedule.order_number} · {formatDate(action.schedule.requested_date)} {action.schedule.requested_time}
          </p>
        </div>

        {action.type === 'approve' ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            Confirmar esta solicitação libera a entrega para a agenda da portaria.
          </div>
        ) : null}

        {action.type === 'reschedule' ? (
          <div className="grid gap-4">
            <div className="grid gap-4">
              <Field label="Nova data">
                {availableDates.length === 0 ? (
                  <AvailabilityNotice label="Nenhuma data disponivel na configuracao atual." />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setPickerMonth(startOfMonth(date ? parseDateKey(date) : parseDateKey(availableDates[0].date)));
                      setDatePickerOpen(true);
                    }}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-slate-300 bg-white px-3 text-left text-sm text-slate-900 transition hover:border-sky-300 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100"
                  >
                    <span className={date ? 'font-semibold text-slate-950' : 'text-slate-500'}>
                      {date ? formatDate(date) : 'Selecionar no calendario'}
                    </span>
                    <CalendarClock size={18} className="text-sky-700" />
                  </button>
                )}
              </Field>
              <Field label="Novo horário">
                {!date ? (
                  <AvailabilityNotice label="Escolha uma data para ver os horarios." />
                ) : availableTimes.length === 0 ? (
                  <AvailabilityNotice label="Sem horarios disponiveis para esta data." />
                ) : (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {availableTimes.map((slot) => {
                      const selected = time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => setTime(slot.time)}
                          className={`rounded-md border px-3 py-2 text-left transition focus:outline-none focus:ring-4 focus:ring-sky-100 ${
                            selected
                              ? 'border-sky-700 bg-sky-50 text-slate-950 ring-1 ring-sky-200'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-slate-50'
                          }`}
                        >
                          <span className="block text-sm font-semibold">{slot.time}</span>
                          <span className="text-xs text-slate-500">{slot.remaining} vaga{slot.remaining === 1 ? '' : 's'}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Field>
              {selectedDayConfig ? (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                  Operação do dia: <strong className="font-semibold text-slate-950">{selectedDayConfig.startTime} às {selectedDayConfig.endTime}</strong>
                  {' '}com janelas de <strong className="font-semibold text-slate-950">{selectedDayConfig.windowMinutes} min</strong>
                  {' '}e <strong className="font-semibold text-slate-950">{selectedDayConfig.docks.length} doca{selectedDayConfig.docks.length === 1 ? '' : 's'}</strong>.
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {action.type !== 'approve' ? (
          <Field label={action.type === 'reject' ? 'Motivo da recusa' : 'Observação'}>
            <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
        ) : null}
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>Voltar</Button>
        <Button type="button" variant={action.type === 'reject' ? 'danger' : 'primary'} disabled={disabled} loading={loading} onClick={submit}>
          Confirmar
        </Button>
      </div>

      {datePickerOpen ? (
        <DatePickerModal
          availabilityByDate={availabilityByDate}
          month={pickerMonth}
          selectedDate={date}
          onMonthChange={setPickerMonth}
          onClose={() => setDatePickerOpen(false)}
          onSelect={(selectedDate) => {
            setDate(selectedDate);
            setTime('');
            setDatePickerOpen(false);
          }}
        />
      ) : null}
    </Modal>
  );
}

function InfoBlock({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-900">{value}</p>
    </div>
  );
}

function DatePickerModal({
  availabilityByDate,
  month,
  selectedDate,
  onMonthChange,
  onSelect,
  onClose
}: {
  availabilityByDate: Record<string, DateAvailability>;
  month: Date;
  selectedDate: string;
  onMonthChange: (date: Date) => void;
  onSelect: (date: string) => void;
  onClose: () => void;
}) {
  const days = buildCalendarGrid(month);
  const monthLabel = month.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  return (
    <Modal title="Escolher nova data" onClose={onClose} size="lg">
      <div className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <Button type="button" variant="secondary" icon={<ChevronLeft size={16} />} onClick={() => onMonthChange(addMonths(month, -1))}>
            Anterior
          </Button>
          <h3 className="text-base font-semibold capitalize text-slate-950">{monthLabel}</h3>
          <Button type="button" variant="secondary" icon={<ChevronRight size={16} />} onClick={() => onMonthChange(addMonths(month, 1))}>
            Próximo
          </Button>
        </div>

        <div className="rounded-md border border-slate-200 bg-white">
          <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            {weekDays.map((day) => (
              <div key={day.index} className="border-r border-slate-200 bg-slate-50 px-2 py-2 last:border-r-0">
                {day.short}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {days.map((day) => {
              const availability = availabilityByDate[day.key];
              const available = Boolean(availability);
              const selected = selectedDate === day.key;

              return (
                <button
                  key={day.key}
                  type="button"
                  disabled={!available}
                  onClick={() => onSelect(day.key)}
                  className={`min-h-20 border-b border-r p-2 text-left transition last:border-r-0 focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed ${
                    selected
                      ? 'border-sky-300 bg-sky-100 text-slate-950'
                      : available
                        ? 'border-slate-200 bg-white text-slate-800 hover:bg-sky-50'
                        : 'border-slate-200 bg-slate-50 text-slate-400'
                  } ${day.inMonth ? '' : 'opacity-60'}`}
                >
                  <span className="block text-sm font-semibold">{day.date.getDate()}</span>
                  <span className="mt-2 block text-[11px] font-medium leading-tight">
                    {availability ? `${availability.availableSlots} horario${availability.availableSlots === 1 ? '' : 's'}` : 'Indisponivel'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function AvailabilityNotice({ label }: { label: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-500">
      {label}
    </div>
  );
}

function buildAvailableDates(config: CalendarConfig, schedules: Schedule[], horizonDays: number, ignoredScheduleId?: string): DateAvailability[] {
  const today = startOfDay(new Date());

  return Array.from({ length: horizonDays }).reduce<DateAvailability[]>((acc, _, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    const key = toDateKey(date);
    const availableSlots = getAvailableTimesForDate(key, config, schedules, ignoredScheduleId).length;

    if (availableSlots > 0) {
      const dayLabel = weekDays[date.getDay()]?.short ?? '';
      acc.push({
        date: key,
        label: `${dayLabel}, ${formatDate(key)}`,
        availableSlots
      });
    }

    return acc;
  }, []);
}

function getAvailableTimesForDate(dateKey: string, config: CalendarConfig, schedules: Schedule[], ignoredScheduleId?: string): TimeAvailability[] {
  const date = parseDateKey(dateKey);
  const dayConfig = config[date.getDay()];
  if (!dayConfig || getDayCapacity(dayConfig) === 0) return [];

  const now = new Date();
  return getDayTimeSlots(dayConfig)
    .filter((time) => dateKey !== toDateKey(now) || timeToDate(dateKey, time) > now)
    .map((time) => {
      const occupied = countSchedulesAt(schedules, dateKey, time, ignoredScheduleId);
      return {
        time,
        remaining: Math.max(dayConfig.docks.length - occupied, 0)
      };
    })
    .filter((slot) => slot.remaining > 0);
}

function countSchedulesAt(schedules: Schedule[], date: string, time: string, ignoredScheduleId?: string) {
  return schedules.filter((schedule) => {
    return (
      schedule.id !== ignoredScheduleId &&
      schedule.requested_date === date &&
      schedule.requested_time === time &&
      blockingStatuses.has(schedule.status)
    );
  }).length;
}

function buildCalendarGrid(month: Date): CalendarDay[] {
  const firstDay = startOfMonth(month);
  const gridStart = new Date(firstDay);
  gridStart.setDate(firstDay.getDate() - firstDay.getDay());

  return Array.from({ length: 42 }).map((_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return {
      key: toDateKey(date),
      date,
      inMonth: date.getMonth() === month.getMonth()
    };
  });
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function timeToDate(dateKey: string, time: string) {
  const date = parseDateKey(dateKey);
  const [hours, minutes] = time.split(':').map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date;
}
