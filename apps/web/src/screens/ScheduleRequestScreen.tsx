import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, ChevronLeft, ChevronRight, PackageCheck, Send, UploadCloud, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Modal, Panel, Select, Textarea } from '../components/ui';
import { storeInvoiceFile } from '../invoiceFiles';
import {
  getDayCapacity,
  getDayTimeSlots,
  loadCalendarConfig,
  weekDays
} from '../scheduleWindows';
import type { CalendarConfig } from '../scheduleWindows';
import type { Schedule } from '../types';
import { formatDate } from '../utils';

const scheduleSchema = z.object({
  supplier_name: z.string().min(2, 'Informe o nome do fornecedor.'),
  order_number: z.string().min(1, 'Informe o pedido ou nota fiscal.'),
  cargo_type: z.string().min(2, 'Informe o tipo de mercadoria.'),
  load_type: z.enum(['PALETIZADA', 'BATIDA']),
  requested_date: z.string().min(1, 'Escolha a data desejada.'),
  requested_time: z.string().min(1, 'Escolha o horario desejado.'),
  quantity_volumes: z.coerce.number().int().positive('Informe a quantidade de volumes.'),
  quantity_items: z.coerce.number().int().positive('Informe a quantidade de itens.'),
  invoice_file_url: z.string().min(1, 'Anexe a nota fiscal.'),
  observations: z.string().optional()
});

type ScheduleForm = z.infer<typeof scheduleSchema>;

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

export function ScheduleRequestScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [calendarConfig, setCalendarConfig] = useState<CalendarConfig>(() => loadCalendarConfig());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => startOfMonth(new Date()));
  const [reviewData, setReviewData] = useState<ScheduleForm | null>(null);
  const [sending, setSending] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors, isSubmitting }
  } = useForm<ScheduleForm>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      load_type: 'PALETIZADA',
      quantity_volumes: 1,
      quantity_items: 1,
      invoice_file_url: '',
      requested_date: '',
      requested_time: ''
    }
  });

  const selectedDate = watch('requested_date');
  const selectedTime = watch('requested_time');
  const selectedDayConfig = selectedDate ? calendarConfig[parseDateKey(selectedDate).getDay()] : null;
  const availableDates = useMemo(
    () => buildAvailableDates(calendarConfig, schedules, availabilityHorizonDays),
    [calendarConfig, schedules]
  );
  const availableTimes = useMemo(
    () => (selectedDate ? getAvailableTimesForDate(selectedDate, calendarConfig, schedules) : []),
    [calendarConfig, schedules, selectedDate]
  );
  const availabilityByDate = useMemo(() => {
    return availableDates.reduce<Record<string, DateAvailability>>((acc, item) => {
      acc[item.date] = item;
      return acc;
    }, {});
  }, [availableDates]);

  useEffect(() => {
    setAvailabilityLoading(true);
    api
      .get<Schedule[]>('/schedules')
      .then((response) => setSchedules(response.data))
      .catch((error) => onError(getApiError(error)))
      .finally(() => setAvailabilityLoading(false));
  }, [onError]);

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
    if (selectedDate && !availableDates.some((item) => item.date === selectedDate)) {
      setValue('requested_date', '', { shouldValidate: true });
      setValue('requested_time', '', { shouldValidate: true });
      return;
    }

    if (selectedTime && !availableTimes.some((slot) => slot.time === selectedTime)) {
      setValue('requested_time', '', { shouldValidate: true });
    }
  }, [availableDates, availableTimes, selectedDate, selectedTime, setValue]);

  function openReview(data: ScheduleForm) {
    setReviewData(data);
  }

  async function submit(data: ScheduleForm) {
    const slotIsAvailable = getAvailableTimesForDate(data.requested_date, calendarConfig, schedules).some(
      (slot) => slot.time === data.requested_time
    );

    if (!slotIsAvailable) {
      onError('A janela selecionada nao esta mais disponivel. Escolha outro horario.');
      return;
    }

    try {
      setSending(true);
      const response = await api.post<Schedule>('/schedules', data);
      reset();
      setFileName('');
      setReviewData(null);
      setSchedules((current) => [...current, response.data]);
      onSuccess('Solicitação enviada. A operação irá confirmar a janela.');
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-5">
      <form className="grid gap-5" onSubmit={handleSubmit(openReview)} noValidate>
        <Panel className="overflow-hidden">
          <SectionHeader
            icon={<UserRound size={19} />}
            title="1. Quem está entregando"
            description="Dados usados pela operação para localizar a entrega na chegada."
          />
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <Field label="Fornecedor" error={errors.supplier_name?.message}>
              <Input placeholder="Ex.: Transportes Alfa" {...register('supplier_name')} />
            </Field>
            <Field label="Pedido ou nota fiscal" error={errors.order_number?.message}>
              <Input placeholder="Ex.: NF-1024" {...register('order_number')} />
            </Field>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <SectionHeader
            icon={<PackageCheck size={19} />}
            title="2. O que será entregue"
            description="Informe volume, itens e tipo de movimentação para a portaria preparar o recebimento."
          />
          <div className="grid gap-4 p-5 md:grid-cols-2">
            <Field label="Tipo de mercadoria" error={errors.cargo_type?.message}>
              <Input placeholder="Ex.: Alimentos secos" {...register('cargo_type')} />
            </Field>
            <Field label="Movimentação" error={errors.load_type?.message}>
              <Select {...register('load_type')}>
                <option value="PALETIZADA">Paletizada</option>
                <option value="BATIDA">Batida</option>
              </Select>
            </Field>
            <Field label="Volumes" error={errors.quantity_volumes?.message}>
              <Input type="number" min={1} {...register('quantity_volumes')} />
            </Field>
            <Field label="Itens" error={errors.quantity_items?.message}>
              <Input type="number" min={1} {...register('quantity_items')} />
            </Field>
            <Field label="Nota fiscal" error={errors.invoice_file_url?.message}>
              <div className="relative rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-sky-700">
                <UploadCloud className="mx-auto text-sky-700" size={24} />
                <p className="mt-2 text-sm font-medium text-slate-800">{fileName || 'Selecionar arquivo'}</p>
                <p className="mt-1 text-xs text-slate-500">PDF, XML, JPG ou PNG</p>
                <Input
                  className="absolute inset-0 h-full cursor-pointer opacity-0"
                  type="file"
                  accept=".pdf,.xml,.jpg,.jpeg,.png"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    setFileName(file?.name ?? '');
                    if (!file) {
                      setValue('invoice_file_url', '', { shouldValidate: true });
                      return;
                    }

                    try {
                      const invoiceUrl = await storeInvoiceFile(file);
                      setValue('invoice_file_url', invoiceUrl, { shouldValidate: true });
                    } catch {
                      setFileName('');
                      setValue('invoice_file_url', '', { shouldValidate: true });
                      onError('Nao foi possivel anexar a nota fiscal. Tente selecionar o arquivo novamente.');
                    }
                  }}
                />
              </div>
            </Field>
            <input type="hidden" {...register('invoice_file_url')} />
            <Field label="Observações">
              <Textarea placeholder="Lacre, restrição, doca preferencial ou informação para a portaria" {...register('observations')} />
            </Field>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <SectionHeader
            icon={<CalendarClock size={19} />}
            title="3. Quando deseja entregar"
            description="Escolha uma data aberta e um horário disponível conforme a configuração da operação."
          />
          <div className="grid gap-5 p-5">
            <Field label="Data desejada" error={errors.requested_date?.message}>
              <input type="hidden" {...register('requested_date')} />
              {availabilityLoading ? (
                <AvailabilityNotice label="Carregando datas disponiveis..." />
              ) : availableDates.length === 0 ? (
                <AvailabilityNotice label="Nenhuma data disponivel na configuracao atual." />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPickerMonth(startOfMonth(selectedDate ? parseDateKey(selectedDate) : parseDateKey(availableDates[0].date)));
                    setDatePickerOpen(true);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-slate-300 bg-white px-3 text-left text-sm text-slate-900 transition hover:border-sky-300 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100"
                >
                  <span className={selectedDate ? 'font-semibold text-slate-950' : 'text-slate-500'}>
                    {selectedDate ? formatDate(selectedDate) : 'Selecionar no calendario'}
                  </span>
                  <CalendarClock size={18} className="text-sky-700" />
                </button>
              )}
            </Field>
            <Field label="Horário sugerido" error={errors.requested_time?.message}>
              <input type="hidden" {...register('requested_time')} />
              {!selectedDate ? (
                <AvailabilityNotice label="Escolha uma data para ver os horarios." />
              ) : availableTimes.length === 0 ? (
                <AvailabilityNotice label="Sem horarios disponiveis para esta data." />
              ) : (
                <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {availableTimes.map((slot) => {
                    const selected = selectedTime === slot.time;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        onClick={() => setValue('requested_time', slot.time, { shouldValidate: true })}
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
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 md:col-span-2">
                Operação do dia: <strong className="font-semibold text-slate-950">{selectedDayConfig.startTime} às {selectedDayConfig.endTime}</strong>
                {' '}com janelas de <strong className="font-semibold text-slate-950">{selectedDayConfig.windowMinutes} min</strong>
                {' '}e <strong className="font-semibold text-slate-950">{selectedDayConfig.docks.length} doca{selectedDayConfig.docks.length === 1 ? '' : 's'}</strong>.
              </div>
            ) : null}
          </div>
        </Panel>

        <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Ao enviar, sua solicitação fica pendente para confirmação da operação.
          </p>
          <Button type="submit" icon={<Send size={18} />} loading={isSubmitting || sending}>
            Revisar solicitação
          </Button>
        </div>
      </form>

      {datePickerOpen ? (
        <DatePickerModal
          availabilityByDate={availabilityByDate}
          month={pickerMonth}
          selectedDate={selectedDate}
          onMonthChange={setPickerMonth}
          onClose={() => setDatePickerOpen(false)}
          onSelect={(date) => {
            setValue('requested_date', date, { shouldValidate: true });
            setValue('requested_time', '', { shouldValidate: true });
            setDatePickerOpen(false);
          }}
        />
      ) : null}

      {reviewData ? (
        <Modal title="Revisar solicitação" onClose={() => setReviewData(null)} size="lg">
          <div className="grid gap-4">
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
              Confira os dados antes de enviar para a operação.
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <ReviewItem label="Fornecedor" value={reviewData.supplier_name} />
              <ReviewItem label="Pedido / NF" value={reviewData.order_number} />
              <ReviewItem label="Mercadoria" value={reviewData.cargo_type} />
              <ReviewItem label="Movimentação" value={reviewData.load_type === 'PALETIZADA' ? 'Paletizada' : 'Batida'} />
              <ReviewItem label="Volumes" value={reviewData.quantity_volumes} />
              <ReviewItem label="Itens" value={reviewData.quantity_items} />
              <ReviewItem label="Data" value={formatDate(reviewData.requested_date)} />
              <ReviewItem label="Horário" value={reviewData.requested_time} />
              <ReviewItem label="Nota fiscal" value={fileName || 'Arquivo selecionado'} />
              <ReviewItem label="Observações" value={reviewData.observations || '-'} />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="secondary" onClick={() => setReviewData(null)} disabled={sending}>
                Voltar e editar
              </Button>
              <Button type="button" icon={<Send size={16} />} loading={sending} onClick={() => submit(reviewData)}>
                Confirmar envio
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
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
    <Modal title="Escolher data da entrega" onClose={onClose} size="lg">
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

function buildAvailableDates(config: CalendarConfig, schedules: Schedule[], horizonDays: number): DateAvailability[] {
  const today = startOfDay(new Date());

  return Array.from({ length: horizonDays }).reduce<DateAvailability[]>((acc, _, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    const key = toDateKey(date);
    const availableSlots = getAvailableTimesForDate(key, config, schedules).length;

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

function getAvailableTimesForDate(dateKey: string, config: CalendarConfig, schedules: Schedule[]): TimeAvailability[] {
  const date = parseDateKey(dateKey);
  const dayConfig = config[date.getDay()];
  if (!dayConfig || getDayCapacity(dayConfig) === 0) return [];

  const now = new Date();
  return getDayTimeSlots(dayConfig)
    .filter((time) => dateKey !== toDateKey(now) || timeToDate(dateKey, time) > now)
    .map((time) => {
      const occupied = countSchedulesAt(schedules, dateKey, time);
      return {
        time,
        remaining: Math.max(dayConfig.docks.length - occupied, 0)
      };
    })
    .filter((slot) => slot.remaining > 0);
}

function countSchedulesAt(schedules: Schedule[], date: string, time: string) {
  return schedules.filter((schedule) => {
    return (
      schedule.requested_date === date &&
      schedule.requested_time === time &&
      blockingStatuses.has(schedule.status)
    );
  }).length;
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

function AvailabilityNotice({ label }: { label: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-500">
      {label}
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-semibold text-slate-950">{value}</div>
    </div>
  );
}

function SectionHeader({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <header className="flex items-start gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-sky-100 text-sky-800">
        {icon}
      </span>
      <div>
        <h2 className="text-base font-semibold text-slate-950">{title}</h2>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>
    </header>
  );
}
