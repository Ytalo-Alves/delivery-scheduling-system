import { BarChart3, Download, Filter } from 'lucide-react';
import { useState } from 'react';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel, Select } from '../components/ui';
import type { ReportData } from '../types';
import { statusOptions } from '../utils';

type ReportFilters = {
  start_date: string;
  end_date: string;
  status: string;
  client_id: string;
  supplier_name: string;
  order_number: string;
  cargo_type: string;
};

const emptyFilters: ReportFilters = {
  start_date: '',
  end_date: '',
  status: '',
  client_id: '',
  supplier_name: '',
  order_number: '',
  cargo_type: ''
};

function cleanFilters(filters: ReportFilters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
}

export function ReportsScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [filters, setFilters] = useState<ReportFilters>(emptyFilters);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadReport() {
    setLoading(true);
    try {
      const response = await api.get<ReportData>('/reports/schedules', {
        params: cleanFilters(filters)
      });
      setReport(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  async function exportCsv() {
    try {
      const response = await api.get('/reports/schedules/export', {
        params: cleanFilters(filters),
        responseType: 'blob'
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'agendamentos.csv';
      link.click();
      URL.revokeObjectURL(url);
      onSuccess('Arquivo CSV gerado.');
    } catch (error) {
      onError(getApiError(error));
    }
  }

  const totals = report?.totals;

  return (
    <div className="grid gap-6">
      <Panel className="p-5">
        <header className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-teal-50 text-teal-700">
            <Filter size={22} />
          </span>
          <h2 className="text-xl font-bold text-zinc-950">Relatorios</h2>
        </header>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Data inicial">
            <Input
              type="date"
              value={filters.start_date}
              onChange={(event) => setFilters({ ...filters, start_date: event.target.value })}
            />
          </Field>
          <Field label="Data final">
            <Input
              type="date"
              value={filters.end_date}
              onChange={(event) => setFilters({ ...filters, end_date: event.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={filters.status}
              onChange={(event) => setFilters({ ...filters, status: event.target.value })}
            >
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
          <Field label="Tipo de carga">
            <Input value={filters.cargo_type} onChange={(event) => setFilters({ ...filters, cargo_type: event.target.value })} />
          </Field>
          <div className="flex items-end gap-2">
            <Button type="button" onClick={loadReport} disabled={loading} icon={<BarChart3 size={18} />}>
              {loading ? 'Gerando...' : 'Gerar'}
            </Button>
            <Button type="button" variant="secondary" onClick={exportCsv} icon={<Download size={18} />}>
              CSV
            </Button>
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total', totals?.total ?? 0],
          ['Aprovados', totals?.approved ?? 0],
          ['Recusados', totals?.rejected ?? 0],
          ['Cancelados', totals?.canceled ?? 0],
          ['Remarcados', totals?.rescheduled ?? 0],
          ['Pendentes', totals?.pending ?? 0],
          ['Volumes', totals?.quantity_volumes ?? 0],
          ['Itens', totals?.quantity_items ?? 0]
        ].map(([label, value]) => (
          <Panel key={label} className="p-5">
            <p className="text-sm font-semibold text-zinc-500">{label}</p>
            <strong className="mt-2 block text-3xl text-zinc-950">{value}</strong>
          </Panel>
        ))}
      </div>
    </div>
  );
}
