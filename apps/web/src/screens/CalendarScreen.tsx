import { Building2, CalendarDays, ChevronLeft, ChevronRight, Clock3, Package, RotateCcw, Save, Settings2, Timer, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, EmptyState, Input, LoadingState, Modal, Panel, StatusBadge } from '../components/ui';
import { api, getApiError } from '../api';
import type { Schedule } from '../types';
import { formatDate } from '../utils';
import {
  buildConfigFromRules,
  buildDockNumbers,
  calendarConfigStorageKey,
  cloneCalendarConfig,
  defaultCalendarConfig,
  defaultDayConfig,
  formatDockRange,
  getDayCapacity,
  getUniqueDocks,
  loadCalendarConfig,
  normalizeDayConfig,
  normalizeWindowMinutes,
  weekDays
} from '../scheduleWindows';
import type { CalendarConfig, DayWindowConfig } from '../scheduleWindows';

type OperationTemplate = {
  startTime: string;
  endTime: string;
  windowMinutes: number;
  dockCount: number;
};

const capacityPresets = [
  { label: 'Padrão CD', values: defaultCalendarConfig },
  {
    label: 'Operação reduzida',
    values: buildConfigFromRules({
      0: { enabled: false, docks: [] },
      1: { startTime: '08:00', endTime: '16:00', windowMinutes: 60, docks: ['01'] },
      2: { startTime: '08:00', endTime: '16:00', windowMinutes: 60, docks: ['01'] },
      3: { startTime: '08:00', endTime: '16:00', windowMinutes: 60, docks: ['01'] },
      4: { startTime: '08:00', endTime: '16:00', windowMinutes: 60, docks: ['01'] },
      5: { startTime: '08:00', endTime: '14:00', windowMinutes: 60, docks: ['01'] },
      6: { enabled: false, docks: [] }
    })
  },
  {
    label: 'Somente dias úteis',
    values: buildConfigFromRules({
      0: { enabled: false, docks: [] },
      1: { docks: ['01', '02'] },
      2: { docks: ['01', '02'] },
      3: { docks: ['01', '02'] },
      4: { docks: ['01', '02'] },
      5: { docks: ['01', '02'] },
      6: { enabled: false, docks: [] }
    })
  }
] satisfies { label: string; values: CalendarConfig }[];

type CalendarDay = {
  key: string;
  date: Date;
  inMonth: boolean;
};

export function CalendarScreen({ onError }: { onError: (message: string) => void }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [calendarConfig, setCalendarConfig] = useState<CalendarConfig>(() => loadCalendarConfig());
  const [draftConfig, setDraftConfig] = useState<CalendarConfig>(() => loadCalendarConfig());
  const [draftOperation, setDraftOperation] = useState<OperationTemplate>(() => getOperationTemplate(loadCalendarConfig()));
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);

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

  const monthDays = useMemo(() => buildCalendarGrid(currentMonth), [currentMonth]);
  const monthKey = currentMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const selectedSchedules = selectedDate ? grouped[selectedDate] ?? [] : [];
  const monthSchedules = schedules.filter((schedule) => isSameMonth(parseDateKey(schedule.requested_date), currentMonth));
  const monthCapacity = monthDays
    .filter((day) => day.inMonth)
    .reduce((sum, day) => sum + getDayCapacity(calendarConfig[day.date.getDay()]), 0);
  const usedWindows = monthSchedules.length;
  const usagePercent = monthCapacity > 0 ? Math.min(Math.round((usedWindows / monthCapacity) * 100), 100) : 0;
  const totalDocks = getUniqueDocks(calendarConfig).length;
  const selectedDayConfig = selectedDate ? calendarConfig[parseDateKey(selectedDate).getDay()] : null;
  const selectedDayCapacity = selectedDayConfig ? getDayCapacity(selectedDayConfig) : 0;
  const draftWeeklyTotal = weekDays.reduce((sum, day) => sum + getDayCapacity(draftConfig[day.index]), 0);
  const draftActiveDays = weekDays.filter((day) => getDayCapacity(draftConfig[day.index]) > 0).length;
  const draftDockCount = getUniqueDocks(draftConfig).length;

  function updateDraftOperation(patch: Partial<OperationTemplate>) {
    const next = { ...draftOperation, ...patch };
    const sharedConfig = templateToDayConfig(next);
    setDraftOperation(next);
    setDraftConfig((config) => {
      return weekDays.reduce<CalendarConfig>((acc, day) => {
        acc[day.index] = normalizeDayConfig({
          ...config[day.index],
          ...sharedConfig,
          enabled: config[day.index].enabled
        });
        return acc;
      }, {});
    });
  }

  function toggleDayBlocked(day: number) {
    setDraftConfig((current) => {
      const nextEnabled = !current[day].enabled;
      const sharedConfig = templateToDayConfig(draftOperation);
      return {
        ...current,
        [day]: normalizeDayConfig({
          ...current[day],
          ...sharedConfig,
          enabled: nextEnabled,
          docks: nextEnabled ? sharedConfig.docks : current[day].docks
        })
      };
    });
  }

  function applyCapacityPreset(values: CalendarConfig) {
    const nextConfig = cloneCalendarConfig(values);
    setDraftConfig(nextConfig);
    setDraftOperation(getOperationTemplate(nextConfig));
  }

  function saveCapacity() {
    setCalendarConfig(draftConfig);
    localStorage.setItem(calendarConfigStorageKey, JSON.stringify(draftConfig));
    setConfigOpen(false);
  }

  function openCapacityConfig() {
    setDraftConfig(calendarConfig);
    setDraftOperation(getOperationTemplate(calendarConfig));
    setConfigOpen(true);
  }

  return (
    <div className="grid gap-6">
      <Panel className="overflow-hidden">
        <header className="grid gap-4 border-b border-slate-200 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-sky-100 text-sky-800 ring-1 ring-sky-200">
              <CalendarDays size={22} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-950">Calendário de janelas</h2>
              <p className="text-sm text-slate-500">Visão mensal compacta com ocupação e total de agendas por dia.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" icon={<Settings2 size={16} />} onClick={openCapacityConfig}>
              Configurar janelas
            </Button>
            <Button type="button" variant="secondary" icon={<ChevronLeft size={16} />} onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}>
              Anterior
            </Button>
            <Button type="button" variant="secondary" icon={<ChevronRight size={16} />} onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>
              Próximo
            </Button>
          </div>
        </header>

        <section className="grid gap-4 border-b border-slate-200 bg-slate-50 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sky-700">Mês operacional</p>
            <h3 className="mt-1 text-2xl font-semibold capitalize text-slate-950">{monthKey}</h3>
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            <CalendarKpi label="Agendadas" value={usedWindows} />
            <CalendarKpi label="Capacidade" value={monthCapacity} />
            <CalendarKpi label="Ocupação" value={`${usagePercent}%`} />
            <CalendarKpi label="Docas cadastradas" value={totalDocks} />
          </div>
        </section>

        {loading ? (
          <LoadingState label="Carregando calendário..." />
        ) : (
          <div className="overflow-x-auto p-4">
            <div className="min-w-[980px] rounded-md border border-slate-200 bg-white">
              <div className="grid grid-cols-7 border-b border-slate-200 text-center text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                {weekDays.map((day) => (
                  <div key={day.index} className="border-r border-slate-200 bg-slate-50 px-2 py-2 last:border-r-0">
                    {day.short}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {monthDays.map((day) => {
                  const items = grouped[day.key] ?? [];
                  const dayConfig = calendarConfig[day.date.getDay()];
                  const totalCapacity = getDayCapacity(dayConfig);
                  const occupied = items.length;
                  const blocked = totalCapacity === 0;
                  const overbooked = totalCapacity > 0 && occupied > totalCapacity;
                  const fill = totalCapacity > 0 ? Math.min((occupied / totalCapacity) * 100, 100) : 0;

                  return (
                    <button
                      key={day.key}
                      type="button"
                      disabled={items.length === 0}
                      onClick={() => setSelectedDate(day.key)}
                      className={`group relative min-h-28 border-b border-r border-slate-200 p-2 text-left transition focus:outline-none focus:ring-4 focus:ring-sky-100 ${
                        day.inMonth
                          ? occupied
                            ? 'bg-sky-50 hover:bg-sky-100'
                            : 'bg-white hover:bg-slate-50'
                          : 'bg-slate-50 text-slate-400 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={day.inMonth ? 'text-sm font-semibold text-slate-900' : 'text-sm font-semibold text-slate-400'}>
                          {day.date.getDate()}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                            blocked
                              ? 'bg-slate-100 text-slate-500 ring-slate-200'
                              : overbooked
                                ? 'bg-red-50 text-red-800 ring-red-200'
                                : 'bg-white text-slate-700 ring-slate-200'
                          }`}
                        >
                          {occupied}/{totalCapacity}
                        </span>
                      </div>

                      <div className="mt-3 flex min-h-10 items-center justify-center">
                        {occupied > 0 ? (
                          <TruckLoadBadge count={occupied} overbooked={overbooked} />
                        ) : (
                          <span className="text-xs font-medium text-slate-400">
                            {blocked ? 'Sem janelas' : 'Livre'}
                          </span>
                        )}
                      </div>

                      <div className="mt-3">
                        <div className="h-1 overflow-hidden rounded-full bg-slate-200">
                          <div className={overbooked ? 'h-full rounded-full bg-red-500' : 'h-full rounded-full bg-sky-700'} style={{ width: `${fill}%` }} />
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{Math.round(fill)}%</span>
                        <span className="truncate">
                          {dayConfig.enabled ? `${dayConfig.startTime}-${dayConfig.endTime}` : 'Fechado'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {schedules.length === 0 ? (
              <EmptyState title="Agenda sem entregas" description="Nenhum agendamento retornado pela API para exibir no calendário." />
            ) : null}
          </div>
        )}
      </Panel>

      <Panel className="p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-sky-700">Leitura da agenda</p>
            <p className="mt-1 text-sm text-slate-500">A capacidade considera docas, horário de operação e duração da janela de recebimento.</p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            <LegendItem tone="cyan" label="Dentro da capacidade" />
            <LegendItem tone="red" label="Acima da capacidade" />
            <LegendItem tone="slate" label="Sem janelas configuradas" />
          </div>
        </div>
      </Panel>

      {configOpen ? (
        <Modal title="Configurar janelas da agenda" onClose={() => setConfigOpen(false)} size="lg">
          <div className="grid gap-5">
            <section className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-950">Operação padrão</p>
                  <p className="mt-1 text-sm text-slate-500">Use estes dados para todos os dias abertos.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <SummaryPill label="Semana" value={`${draftWeeklyTotal} janelas`} />
                  <SummaryPill label="Dias" value={draftActiveDays} />
                  <SummaryPill label="Docas" value={draftDockCount} />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_1.1fr]">
                <ConfigField icon={<Clock3 size={15} />} label="Início">
                  <Input
                    type="time"
                    value={draftOperation.startTime}
                    onChange={(event) => updateDraftOperation({ startTime: event.target.value })}
                  />
                </ConfigField>
                <ConfigField icon={<Clock3 size={15} />} label="Fim">
                  <Input
                    type="time"
                    value={draftOperation.endTime}
                    onChange={(event) => updateDraftOperation({ endTime: event.target.value })}
                  />
                </ConfigField>
                <ConfigField icon={<Timer size={15} />} label="Janela (min)">
                  <Input
                    type="number"
                    min={15}
                    step={15}
                    value={draftOperation.windowMinutes}
                    onChange={(event) => updateDraftOperation({ windowMinutes: Number(event.target.value) })}
                  />
                </ConfigField>
                <ConfigField icon={<Building2 size={15} />} label="Quantidade de docas">
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    value={draftOperation.dockCount}
                    onChange={(event) => updateDraftOperation({ dockCount: Number(event.target.value) })}
                  />
                </ConfigField>
              </div>

              <div className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">
                Docas geradas: <strong className="font-semibold text-slate-950">{formatDockRange(buildDockNumbers(draftOperation.dockCount))}</strong>
              </div>
            </section>

            <section className="grid gap-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-950">Dias de recebimento</p>
                <div className="flex flex-wrap gap-2">
                  {capacityPresets.map((preset) => (
                    <Button key={preset.label} type="button" variant="secondary" className="min-h-8 px-2.5 py-1 text-xs" onClick={() => applyCapacityPreset(preset.values)}>
                      {preset.label}
                    </Button>
                  ))}
                  <Button type="button" variant="ghost" className="min-h-8 px-2.5 py-1 text-xs" icon={<RotateCcw size={14} />} onClick={() => applyCapacityPreset(defaultCalendarConfig)}>
                    Restaurar
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {weekDays.map((day) => {
                  const dayConfig = draftConfig[day.index];
                  const isOpen = dayConfig.enabled && getDayCapacity(dayConfig) > 0;
                  const dayCapacity = getDayCapacity(dayConfig);

                  return (
                    <button
                      key={day.index}
                      type="button"
                      className={`h-16 rounded-md border px-2 text-center transition focus:outline-none focus:ring-4 focus:ring-sky-100 ${
                        isOpen
                          ? 'border-sky-300 bg-sky-50 text-slate-950'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                      onClick={() => toggleDayBlocked(day.index)}
                    >
                      <span className="block text-sm font-semibold">{day.short}</span>
                      <span className="mt-0.5 block text-xs leading-tight">{isOpen ? `${dayCapacity} janelas` : 'Fechado'}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setConfigOpen(false)}>
                Cancelar
              </Button>
              <Button type="button" icon={<Save size={16} />} onClick={saveCapacity}>
                Salvar configuração
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {selectedDate ? (
        <Modal title={`Agendamentos de ${formatDate(selectedDate)}`} onClose={() => setSelectedDate(null)} size="xl">
          <div className="grid gap-4">
            <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 md:grid-cols-4">
              <CalendarKpi label="Agendamentos" value={selectedSchedules.length} />
              <CalendarKpi label="Janelas do dia" value={selectedDayCapacity} />
              <CalendarKpi label="Disponíveis" value={Math.max(selectedDayCapacity - selectedSchedules.length, 0)} />
              <CalendarKpi label="Docas" value={selectedDayConfig?.docks.join(', ') || '-'} />
            </div>

            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Horário</th>
                    <th className="px-4 py-3">Fornecedor</th>
                    <th className="px-4 py-3">Pedido</th>
                    <th className="px-4 py-3">Carga</th>
                    <th className="px-4 py-3">Doca</th>
                    <th className="px-4 py-3">Motorista</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedSchedules
                    .slice()
                    .sort((a, b) => a.requested_time.localeCompare(b.requested_time))
                    .map((schedule) => (
                      <tr key={schedule.id} className="bg-white">
                        <td className="px-4 py-4 font-semibold text-slate-950">
                          <span className="inline-flex items-center gap-2">
                            <Clock3 size={15} className="text-sky-700" />
                            {schedule.requested_time}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-700">{schedule.supplier_name}</td>
                        <td className="px-4 py-4 text-slate-500">{schedule.order_number}</td>
                        <td className="px-4 py-4 text-slate-500">
                          <span className="inline-flex items-center gap-2">
                            <Package size={15} />
                            {schedule.cargo_type}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-500">{schedule.dock ?? 'A definir'}</td>
                        <td className="px-4 py-4 text-slate-500">
                          <span className="inline-flex items-center gap-2">
                            <Truck size={15} />
                            {schedule.driver_name ?? 'Aguardando'}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={schedule.status} />
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function CalendarKpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function ConfigField({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
      <span className="flex items-center gap-1.5">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}

function SummaryPill({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-2 rounded-md bg-slate-100 px-2.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-950">{value}</span>
    </span>
  );
}

function LegendItem({ tone, label }: { tone: 'cyan' | 'red' | 'slate'; label: string }) {
  const tones = {
    cyan: 'bg-cyan-400',
    red: 'bg-red-400',
    slate: 'bg-slate-600'
  };

  return (
    <div className="flex items-center gap-2 text-slate-500">
      <span className={`h-2.5 w-2.5 rounded-full ${tones[tone]}`} />
      {label}
    </div>
  );
}

function TruckLoadBadge({ count, overbooked }: { count: number; overbooked: boolean }) {
  return (
    <div className="relative h-10 w-16">
      <div
        className={`absolute left-0 top-2 flex h-6 w-10 items-center justify-center rounded-md border ${
          overbooked
            ? 'border-red-300 bg-red-50 text-red-800'
            : 'border-sky-300 bg-sky-100 text-sky-900'
        }`}
      >
        <span className="text-sm font-black tabular-nums leading-none">{count}</span>
      </div>
      <div
        className={`absolute right-3 top-4 h-4 w-4 rounded-r-md border-y border-r ${
          overbooked ? 'border-red-300 bg-red-50' : 'border-sky-300 bg-sky-100'
        }`}
      />
      <div className="absolute right-1 top-6 h-2.5 w-2 rounded-sm bg-slate-400" />
      <div className="absolute bottom-0 left-2 h-3 w-3 rounded-full border-2 border-white bg-slate-500" />
      <div className="absolute bottom-0 right-4 h-3 w-3 rounded-full border-2 border-white bg-slate-500" />
      <div className="absolute bottom-2 left-0 right-3 h-0.5 rounded-full bg-slate-300" />
    </div>
  );
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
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

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function isSameMonth(date: Date, month: Date) {
  return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
}

function getOperationTemplate(config: CalendarConfig): OperationTemplate {
  const firstOpenDay = weekDays.map((day) => config[day.index]).find((day) => day.enabled && day.docks.length > 0);
  const source = firstOpenDay ?? defaultDayConfig;
  return {
    startTime: source.startTime,
    endTime: source.endTime,
    windowMinutes: source.windowMinutes,
    dockCount: source.docks.length
  };
}

function templateToDayConfig(template: OperationTemplate): Pick<DayWindowConfig, 'startTime' | 'endTime' | 'windowMinutes' | 'docks'> {
  return {
    startTime: template.startTime,
    endTime: template.endTime,
    windowMinutes: normalizeWindowMinutes(template.windowMinutes),
    docks: buildDockNumbers(template.dockCount)
  };
}
