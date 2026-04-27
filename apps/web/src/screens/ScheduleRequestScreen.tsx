import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Send } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel, Select, Textarea } from '../components/ui';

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
    <Panel className="p-5">
      <header className="mb-5 flex items-center gap-3">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-teal-50 text-teal-700">
          <FileText size={22} />
        </span>
        <div>
          <h2 className="text-xl font-bold text-zinc-950">Solicitar agendamento</h2>
          <p className="text-sm font-medium text-zinc-500">A solicitacao sera registrada como pendente.</p>
        </div>
      </header>

      <form className="grid gap-4 lg:grid-cols-2" onSubmit={handleSubmit(submit)}>
        <Field label="Fornecedor" error={errors.supplier_name?.message}>
          <Input {...register('supplier_name')} />
        </Field>
        <Field label="Numero do pedido" error={errors.order_number?.message}>
          <Input {...register('order_number')} />
        </Field>
        <Field label="Tipo da carga" error={errors.cargo_type?.message}>
          <Input {...register('cargo_type')} />
        </Field>
        <Field label="Movimentacao" error={errors.load_type?.message}>
          <Select {...register('load_type')}>
            <option value="PALETIZADA">Paletizada</option>
            <option value="BATIDA">Batida</option>
          </Select>
        </Field>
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
        <Field label="Nota fiscal" error={errors.invoice_file_url?.message}>
          <Input
            type="file"
            accept=".pdf,.xml,.jpg,.jpeg,.png"
            onChange={(event) => {
              const file = event.target.files?.[0];
              const value = file ? `invoice://${file.name}` : '';
              setFileName(file?.name ?? '');
              setValue('invoice_file_url', value, { shouldValidate: true });
            }}
          />
        </Field>
        <input type="hidden" {...register('invoice_file_url')} />
        <div className="self-end rounded-md bg-zinc-50 px-3 py-2 text-sm font-semibold text-zinc-600 ring-1 ring-zinc-200">
          {fileName || 'Nenhum arquivo selecionado'}
        </div>
        <Field label="Observacoes" error={errors.observations?.message}>
          <Textarea className="lg:col-span-2" {...register('observations')} />
        </Field>
        <div className="flex justify-end lg:col-span-2">
          <Button type="submit" disabled={isSubmitting} icon={<Send size={18} />}>
            {isSubmitting ? 'Enviando...' : 'Enviar solicitacao'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
