import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarClock, FileText, PackageCheck, Send, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel, Select, StatusBadge, Textarea } from '../components/ui';

const scheduleSchema = z.object({
  supplier_name: z.string().min(2, 'Informe o fornecedor'),
  order_number: z.string().min(1, 'Informe o pedido'),
  cargo_type: z.string().min(2, 'Informe o tipo de carga'),
  load_type: z.enum(['PALETIZADA', 'BATIDA']),
  requested_date: z.string().min(1, 'Informe a data'),
  requested_time: z.string().min(1, 'Informe o horario'),
  quantity_volumes: z.coerce.number().int().positive('Informe volumes'),
  quantity_items: z.coerce.number().int().positive('Informe itens'),
  invoice_file_url: z.string().min(1, 'Anexe a nota fiscal'),
  observations: z.string().optional()
});

type ScheduleForm = z.infer<typeof scheduleSchema>;

export function ScheduleRequestScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [fileName, setFileName] = useState('');
  const {
    register,
    handleSubmit,
    setValue,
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

  async function submit(data: ScheduleForm) {
    try {
      await api.post('/schedules', data);
      reset();
      setFileName('');
      onSuccess('Solicitacao enviada com status pendente.');
    } catch (error) {
      onError(getApiError(error));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <Panel className="p-5">
      <header className="mb-6 flex items-center gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">
          <FileText size={22} />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-slate-950">Solicitar agendamento</h2>
          <p className="text-sm text-slate-500">A solicitacao sera registrada como pendente.</p>
        </div>
      </header>

      <form className="grid gap-5" onSubmit={handleSubmit(submit)}>
        <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:grid-cols-2">
          <SectionTitle icon={<PackageCheck size={18} />} title="Dados do fornecedor e pedido" />
          <Field label="Fornecedor" error={errors.supplier_name?.message}>
            <Input placeholder="Nome do fornecedor" {...register('supplier_name')} />
          </Field>
          <Field label="Numero do pedido" error={errors.order_number?.message}>
            <Input placeholder="Ex: PED-1024" {...register('order_number')} />
          </Field>
          <Field label="Tipo da carga" error={errors.cargo_type?.message}>
            <Input placeholder="Ex: Alimentos secos" {...register('cargo_type')} />
          </Field>
          <Field label="Movimentacao" error={errors.load_type?.message}>
            <Select {...register('load_type')}>
              <option value="PALETIZADA">Paletizada</option>
              <option value="BATIDA">Batida</option>
            </Select>
          </Field>
        </section>

        <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:grid-cols-2">
          <SectionTitle icon={<CalendarClock size={18} />} title="Carga, data e horario" />
          <Field label="Data solicitada" error={errors.requested_date?.message}>
            <Input type="date" {...register('requested_date')} />
          </Field>
          <Field label="Horario solicitado" error={errors.requested_time?.message}>
            <Input type="time" {...register('requested_time')} />
          </Field>
          <Field label="Volumes" error={errors.quantity_volumes?.message}>
            <Input type="number" min={1} {...register('quantity_volumes')} />
          </Field>
          <Field label="Itens" error={errors.quantity_items?.message}>
            <Input type="number" min={1} {...register('quantity_items')} />
          </Field>
        </section>

        <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4">
          <SectionTitle icon={<UploadCloud size={18} />} title="Nota fiscal e observacoes" />
          <Field label="Nota fiscal" error={errors.invoice_file_url?.message}>
            <div className="relative rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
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
          <Field label="Observacoes" error={errors.observations?.message}>
            <Textarea placeholder="Instrucao de descarga, doca preferencial ou restricao operacional" {...register('observations')} />
          </Field>
        </section>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} icon={<Send size={18} />}>
            {isSubmitting ? 'Enviando...' : 'Enviar solicitacao'}
          </Button>
        </div>
      </form>
      </Panel>

      <Panel className="p-5 xl:sticky xl:top-6 xl:self-start">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-blue-600">Revisao</p>
        <h3 className="mt-2 text-lg font-semibold text-slate-950">Resumo antes do envio</h3>
        <div className="mt-5 grid gap-3">
          <ReviewItem label="Status inicial" value={<StatusBadge status="PENDING" />} />
          <ReviewItem label="Fornecedor" value={preview.supplier_name || '-'} />
          <ReviewItem label="Pedido" value={preview.order_number || '-'} />
          <ReviewItem label="Janela" value={`${preview.requested_date || '-'} ${preview.requested_time || ''}`} />
          <ReviewItem label="Volumes / itens" value={`${preview.quantity_volumes || 0} / ${preview.quantity_items || 0}`} />
          <ReviewItem label="Nota fiscal" value={fileName || 'Pendente'} />
        </div>
      </Panel>
    </div>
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
    <div className="rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200">
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <div className="mt-1 break-words text-sm font-medium text-slate-900">{value}</div>
    </div>
  );
}
