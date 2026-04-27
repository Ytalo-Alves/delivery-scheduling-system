import { BarChart3, Download, Filter, Package, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Panel, Select, StatCard, StatusBadge } from '../components/ui';
import type { ReportData } from '../types';
import { formatDate, statusOptions } from '../utils';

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
        <header className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Filter size={22} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-950">Filtros do relatorio</h2>
            <p className="text-sm text-slate-500">Analise por periodo, fornecedor, status e carga.</p>
          </div>
          </div>
          <Button type="button" variant="secondary" onClick={exportCsv} icon={<Download size={18} />}>
            Exportar CSV
          </Button>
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
          </div>
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total', value: totals?.total ?? 0, tone: 'blue' as const, icon: <TrendingUp size={22} /> },
          { label: 'Aprovados', value: totals?.approved ?? 0, tone: 'green' as const, icon: <BarChart3 size={22} /> },
          { label: 'Recusados', value: totals?.rejected ?? 0, tone: 'red' as const, icon: <BarChart3 size={22} /> },
          { label: 'Cancelados', value: totals?.canceled ?? 0, tone: 'slate' as const, icon: <BarChart3 size={22} /> },
          { label: 'Remarcados', value: totals?.rescheduled ?? 0, tone: 'blue' as const, icon: <BarChart3 size={22} /> },
          { label: 'Pendentes', value: totals?.pending ?? 0, tone: 'amber' as const, icon: <BarChart3 size={22} /> },
          { label: 'Volumes', value: totals?.quantity_volumes ?? 0, tone: 'slate' as const, icon: <Package size={22} /> },
          { label: 'Itens', value: totals?.quantity_items ?? 0, tone: 'slate' as const, icon: <Package size={22} /> }
        ].map((item) => (
          <StatCard key={item.label} label={item.label} value={item.value} tone={item.tone} icon={item.icon} />
        ))}
      </div>

      <Panel className="overflow-hidden">
        <header className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Resultados</h2>
          <p className="text-sm text-slate-500">Agendamentos retornados pelo relatorio.</p>
        </header>
        {loading ? (
          <LoadingState label="Gerando relatorio..." />
        ) : report?.items?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Data</th>
                  <th className="px-5 py-3">Fornecedor</th>
                  <th className="px-5 py-3">Pedido</th>
                  <th className="px-5 py-3">Carga</th>
                  <th className="px-5 py-3">Volumes</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.items.map((schedule) => (
                  <tr key={schedule.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-700">
                      {formatDate(schedule.requested_date)}<br />
                      <span className="text-xs text-slate-500">{schedule.requested_time}</span>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-950">{schedule.supplier_name}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.order_number}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.cargo_type}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.quantity_volumes}</td>
                    <td className="px-5 py-4"><StatusBadge status={schedule.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nenhum resultado gerado" description="Use os filtros acima para gerar um relatorio." icon={<BarChart3 size={22} />} />
        )}
      </Panel>
    </div>
  );
}
