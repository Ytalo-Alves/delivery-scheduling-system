import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, Check, FileText, PackageCheck, Send, UploadCloud, UserRound } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel, Select, StatusBadge, Textarea } from '../components/ui';

const scheduleSchema = z.object({
  supplier_name: z.string().min(2, 'Informe o nome do fornecedor para continuar.'),
  order_number: z.string().min(1, 'Informe o número do pedido ou nota para identificar a entrega.'),
  cargo_type: z.string().min(2, 'Informe o tipo de mercadoria transportada.'),
  load_type: z.enum(['PALETIZADA', 'BATIDA']),
  requested_date: z.string().min(1, 'Escolha uma data disponível para o agendamento.'),
  requested_time: z.string().min(1, 'Informe um horário disponível para concluir o agendamento.'),
  quantity_volumes: z.coerce.number().int().positive('Informe a quantidade de volumes.'),
  quantity_items: z.coerce.number().int().positive('Informe a quantidade de itens.'),
  invoice_file_url: z.string().min(1, 'Anexe ou informe a nota fiscal antes de confirmar.'),
  observations: z.string().optional()
});

type ScheduleForm = z.infer<typeof scheduleSchema>;
type Step = 0 | 1 | 2 | 3;

const steps = [
  { title: 'Fornecedor', icon: UserRound, fields: ['supplier_name', 'order_number'] as const },
  { title: 'Entrega', icon: PackageCheck, fields: ['cargo_type', 'load_type', 'quantity_volumes', 'quantity_items', 'invoice_file_url'] as const },
  { title: 'Horário', icon: CalendarClock, fields: ['requested_date', 'requested_time'] as const },
  { title: 'Confirmação', icon: Check, fields: [] as const }
];

const timeSlots = [
  { value: '08:00', status: 'Disponível' },
  { value: '09:00', status: 'Ocupado', disabled: true },
  { value: '10:00', status: 'Disponível' },
  { value: '11:00', status: 'Disponível' },
  { value: '13:00', status: 'Ocupado', disabled: true },
  { value: '14:00', status: 'Disponível' },
  { value: '15:00', status: 'Disponível' },
  { value: '16:00', status: 'Disponível' }
];

export function ScheduleRequestScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [step, setStep] = useState<Step>(0);
  const [fileName, setFileName] = useState('');
  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    watch,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ScheduleForm>({
    resolver: zodResolver(scheduleSchema),
    defaultValues: {
      load_type: 'PALETIZADA',
      quantity_volumes: 1,
      quantity_items: 1,
      invoice_file_url: ''
    }
  });
  const preview = watch();

  async function goNext() {
    const valid = await trigger(steps[step].fields);
    if (valid) setStep((Math.min(step + 1, 3) as Step));
  }

  async function submit(data: ScheduleForm) {
    try {
      await api.post('/schedules', data);
      reset();
      setFileName('');
      setStep(0);
      onSuccess('Agendamento criado com sucesso. A entrega foi registrada para a data e horário selecionados.');
    } catch (error) {
      onError(getApiError(error));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Panel className="overflow-hidden">
        <header className="border-b border-slate-200 px-5 py-5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
              <FileText size={22} />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Solicitar agendamento</h2>
              <p className="text-sm text-slate-500">Preencha em etapas e revise antes de enviar para aprovação.</p>
            </div>
          </div>
          <Stepper current={step} />
        </header>

        <form className="grid gap-6 p-5" onSubmit={handleSubmit(submit)}>
          {step === 0 ? (
            <section className="grid gap-4 lg:grid-cols-2">
              <SectionTitle icon={<UserRound size={18} />} title="Dados do fornecedor" />
              <Field label="Nome do fornecedor" error={errors.supplier_name?.message}>
                <Input placeholder="Ex: Transportes Alfa" {...register('supplier_name')} />
              </Field>
              <Field label="Número do pedido ou nota" error={errors.order_number?.message}>
                <Input placeholder="Ex: PED-1024" {...register('order_number')} />
              </Field>
              <Field label="Responsável">
                <Input placeholder="Nome do contato" disabled />
              </Field>
              <Field label="Contato">
                <Input placeholder="Telefone ou e-mail" disabled />
              </Field>
            </section>
          ) : null}

          {step === 1 ? (
            <section className="grid gap-4 lg:grid-cols-2">
              <SectionTitle icon={<PackageCheck size={18} />} title="Dados da entrega" />
              <Field label="Tipo de mercadoria" error={errors.cargo_type?.message}>
                <Input placeholder="Ex: Alimentos secos" {...register('cargo_type')} />
              </Field>
              <Field label="Tipo de veículo / movimentação" error={errors.load_type?.message}>
                <Select {...register('load_type')}>
                  <option value="PALETIZADA">Paletizada</option>
                  <option value="BATIDA">Batida</option>
                </Select>
              </Field>
              <Field label="Quantidade de volumes" error={errors.quantity_volumes?.message}>
                <Input type="number" min={1} {...register('quantity_volumes')} />
              </Field>
              <Field label="Quantidade de itens" error={errors.quantity_items?.message}>
                <Input type="number" min={1} {...register('quantity_items')} />
              </Field>
              <Field label="Nota fiscal" error={errors.invoice_file_url?.message}>
                <div className="relative rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
                  <UploadCloud className="mx-auto text-blue-600" size={26} />
                  <p className="mt-2 text-sm font-medium text-slate-900">{fileName || 'Selecionar arquivo da nota fiscal'}</p>
                  <p className="mt-1 text-xs text-slate-500">PDF, XML, JPG ou PNG</p>
                  <Input
                    className="absolute inset-0 h-full cursor-pointer opacity-0"
                    type="file"
                    accept=".pdf,.xml,.jpg,.jpeg,.png"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      const value = file ? `invoice://${file.name}` : '';
                      setFileName(file?.name ?? '');
                      setValue('invoice_file_url', value, { shouldValidate: true });
                    }}
                  />
                </div>
              </Field>
              <input type="hidden" {...register('invoice_file_url')} />
              <Field label="Observações">
                <Textarea placeholder="Instrução de descarga, restrição operacional ou doca preferencial" {...register('observations')} />
              </Field>
            </section>
          ) : null}

          {step === 2 ? (
            <section className="grid gap-5">
              <SectionTitle icon={<CalendarClock size={18} />} title="Data, horário e doca" />
              <div className="grid gap-4 lg:grid-cols-2">
                <Field label="Data desejada" error={errors.requested_date?.message}>
                  <Input type="date" {...register('requested_date')} />
                </Field>
                <Field label="Doca">
                  <Input value="A definir pela operação" disabled />
                </Field>
              </div>
              <Field label="Horário disponível" error={errors.requested_time?.message}>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot.value}
                      type="button"
                      disabled={slot.disabled}
                      onClick={() => setValue('requested_time', slot.value, { shouldValidate: true })}
                      className={`rounded-2xl border p-3 text-left transition focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-55 ${
                        preview.requested_time === slot.value
                          ? 'border-blue-500 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/50'
                      }`}
                    >
                      <span className="block text-sm font-semibold">{slot.value}</span>
                      <span className="text-xs text-slate-500">{slot.status}</span>
                    </button>
                  ))}
                </div>
              </Field>
            </section>
          ) : null}

          {step === 3 ? <Confirmation preview={preview} fileName={fileName} /> : null}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-5 sm:flex-row sm:justify-between">
            <Button type="button" variant="secondary" disabled={step === 0 || isSubmitting} onClick={() => setStep((Math.max(step - 1, 0) as Step))}>
              Voltar
            </Button>
            {step < 3 ? (
              <Button type="button" onClick={goNext}>
                Continuar
              </Button>
            ) : (
              <Button type="submit" disabled={isSubmitting} loading={isSubmitting} icon={<Send size={18} />}>
                Confirmar agendamento
              </Button>
            )}
          </div>
        </form>
      </Panel>

      <Panel className="p-5 xl:sticky xl:top-8 xl:self-start">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-blue-600">Resumo</p>
        <h3 className="mt-2 text-lg font-semibold text-slate-950">Prévia do agendamento</h3>
        <div className="mt-5 grid gap-3">
          <ReviewItem label="Status inicial" value={<StatusBadge status="PENDING" />} />
          <ReviewItem label="Fornecedor" value={preview.supplier_name || '-'} />
          <ReviewItem label="Pedido / NF" value={preview.order_number || '-'} />
          <ReviewItem label="Janela" value={`${preview.requested_date || '-'} ${preview.requested_time || ''}`} />
          <ReviewItem label="Carga" value={preview.cargo_type || '-'} />
          <ReviewItem label="Volumes / itens" value={`${preview.quantity_volumes || 0} / ${preview.quantity_items || 0}`} />
        </div>
      </Panel>
    </div>
  );
}

function Stepper({ current }: { current: Step }) {
  return (
    <div className="mt-6 grid gap-2 sm:grid-cols-4">
      {steps.map((item, index) => {
        const Icon = item.icon;
        const active = index === current;
        const done = index < current;
        return (
          <div key={item.title} className={`rounded-2xl border p-3 ${active ? 'border-blue-200 bg-blue-50' : 'border-slate-200 bg-white'}`}>
            <div className="flex items-center gap-2">
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${done ? 'bg-green-600 text-white' : active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                {done ? <Check size={16} /> : <Icon size={16} />}
              </span>
              <div>
                <p className="text-xs font-medium text-slate-500">{index + 1}</p>
                <p className="text-sm font-semibold text-slate-950">{item.title}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Confirmation({ preview, fileName }: { preview: Partial<ScheduleForm>; fileName: string }) {
  return (
    <section className="grid gap-4">
      <SectionTitle icon={<Check size={18} />} title="Confirmação" />
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
        <ReviewItem label="Fornecedor" value={preview.supplier_name || '-'} />
        <ReviewItem label="Data" value={preview.requested_date || '-'} />
        <ReviewItem label="Horário" value={preview.requested_time || '-'} />
        <ReviewItem label="Doca" value="A definir" />
        <ReviewItem label="Mercadoria" value={preview.cargo_type || '-'} />
        <ReviewItem label="Responsável" value="Cliente solicitante" />
        <ReviewItem label="Nota fiscal" value={fileName || 'Pendente'} />
        <ReviewItem label="Observações" value={preview.observations || '-'} />
      </div>
    </section>
  );
}

function SectionTitle({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 lg:col-span-2">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">{icon}</span>
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-medium text-slate-900">{value}</div>
    </div>
  );
}
