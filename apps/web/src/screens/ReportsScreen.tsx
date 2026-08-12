import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  Layers3,
  Package,
  PackageOpen,
  PieChart,
  TrendingUp,
  Users
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getApiError } from '../api';
import {
  ActiveFilters,
  Button,
  EmptyState,
  Field,
  FilterButton,
  FilterDrawer,
  Input,
  LoadingState,
  Panel,
  Select,
  StatusBadge
} from '../components/ui';
import type { ReportData, ScheduleStatus } from '../types';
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
  const [draftFilters, setDraftFilters] = useState<ReportFilters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadReport(nextFilters = filters) {
    setLoading(true);
    try {
      const response = await api.get<ReportData>('/reports/schedules', {
        params: cleanFilters(nextFilters)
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
  const activeFilters = useMemo(() => buildActiveFilters(filters), [filters]);
  const analytics = useMemo(() => buildReportAnalytics(report), [report]);

  async function applyFilters(nextFilters: ReportFilters) {
    setFilters(nextFilters);
    setDraftFilters(nextFilters);
    setFiltersOpen(false);
    await loadReport(nextFilters);
  }

  async function clearFilters() {
    setFilters(emptyFilters);
    setDraftFilters(emptyFilters);
    setReport(null);
  }

  function removeFilter(key: string) {
    const nextFilters = { ...filters, [key]: '' };
    setFilters(nextFilters);
    setDraftFilters(nextFilters);
  }

  return (
    <div className="grid gap-6">
      <Panel className="p-5">
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Relatórios de desempenho</h2>
            <p className="text-sm text-slate-500">Gere uma visão por período, fornecedor, status ou tipo de carga.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <FilterButton
              activeCount={activeFilters.length}
              onClick={() => {
                setDraftFilters(filters);
                setFiltersOpen(true);
              }}
              label="Filtros"
            />
            <Button type="button" onClick={() => loadReport()} disabled={loading} icon={<BarChart3 size={18} />}>
              {loading ? 'Gerando...' : 'Gerar relatório'}
            </Button>
            <Button type="button" variant="secondary" onClick={exportCsv} icon={<Download size={18} />}>
              Exportar CSV
            </Button>
          </div>
        </header>
        <div className="mt-4">
          <ActiveFilters filters={activeFilters} onRemove={removeFilter} onClear={clearFilters} />
        </div>
      </Panel>

      {filtersOpen ? (
        <FilterDrawer
          title="Filtros do relatório"
          description="Escolha os critérios e aplique para atualizar os indicadores."
          loading={loading}
          onClose={() => setFiltersOpen(false)}
          onClear={() => setDraftFilters(emptyFilters)}
          onApply={() => applyFilters(draftFilters)}
        >
          <Field label="Data inicial">
            <Input
              type="date"
              value={draftFilters.start_date}
              onChange={(event) => setDraftFilters({ ...draftFilters, start_date: event.target.value })}
            />
          </Field>
          <Field label="Data final">
            <Input
              type="date"
              value={draftFilters.end_date}
              onChange={(event) => setDraftFilters({ ...draftFilters, end_date: event.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={draftFilters.status}
              onChange={(event) => setDraftFilters({ ...draftFilters, status: event.target.value })}
            >
              <option value="">Todos</option>
              {statusOptions.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Cliente ID">
            <Input value={draftFilters.client_id} onChange={(event) => setDraftFilters({ ...draftFilters, client_id: event.target.value })} />
          </Field>
          <Field label="Fornecedor">
            <Input value={draftFilters.supplier_name} onChange={(event) => setDraftFilters({ ...draftFilters, supplier_name: event.target.value })} />
          </Field>
          <Field label="Pedido">
            <Input value={draftFilters.order_number} onChange={(event) => setDraftFilters({ ...draftFilters, order_number: event.target.value })} />
          </Field>
          <Field label="Tipo de carga">
            <Input value={draftFilters.cargo_type} onChange={(event) => setDraftFilters({ ...draftFilters, cargo_type: event.target.value })} />
          </Field>
        </FilterDrawer>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Agendamentos" value={totals?.total ?? 0} hint="Total retornado pelo filtro" icon={<TrendingUp size={20} />} tone="sky" />
        <MetricCard label="Taxa de conclusão" value={`${analytics.completionRate}%`} hint={`${totals?.completed ?? 0} finalizados`} icon={<CheckCircle2 size={20} />} tone="emerald" />
        <MetricCard label="Em aberto" value={analytics.openCount} hint="Pendentes, confirmados, portaria e recebimento" icon={<Clock3 size={20} />} tone="amber" />
        <MetricCard label="Volume médio" value={analytics.averageVolumes} hint={`${totals?.quantity_volumes ?? 0} volumes no período`} icon={<Package size={20} />} tone="slate" />
        <MetricCard label="Itens movimentados" value={totals?.quantity_items ?? 0} hint={`${analytics.averageItems} itens por agenda`} icon={<PackageOpen size={20} />} tone="sky" />
        <MetricCard label="Fornecedores" value={analytics.uniqueSuppliers} hint="Fornecedores únicos no filtro" icon={<Users size={20} />} tone="slate" />
        <MetricCard label="Perdas operacionais" value={`${analytics.lossRate}%`} hint={`${analytics.lossCount} recusados/cancelados`} icon={<AlertTriangle size={20} />} tone="red" />
        <MetricCard label="Remarcações" value={`${analytics.rescheduleRate}%`} hint={`${totals?.rescheduled ?? 0} agendas remarcadas`} icon={<Activity size={20} />} tone="amber" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-5">
          <header className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Funil de status</h2>
              <p className="mt-1 text-sm text-slate-500">Distribuição operacional dos agendamentos filtrados.</p>
            </div>
            <PieChart className="text-slate-400" size={22} />
          </header>
          <div className="grid gap-3">
            {analytics.statusBreakdown.map((item) => (
              <ProgressRow key={item.status} label={item.label} value={item.value} percent={item.percent} tone={item.tone} />
            ))}
          </div>
        </Panel>

        <Panel className="p-5">
          <header className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-950">Leitura rápida</h2>
              <p className="mt-1 text-sm text-slate-500">Resumo do desempenho dentro do filtro aplicado.</p>
            </div>
            <Layers3 className="text-slate-400" size={22} />
          </header>
          <div className="grid gap-3">
            <InsightLine label="Maior dia em volume" value={analytics.peakDay ? `${formatDate(analytics.peakDay.date)} - ${analytics.peakDay.volumes} volumes` : 'Sem dados'} />
            <InsightLine label="Tipo de carga predominante" value={analytics.topLoadType ? `${analytics.topLoadType.label} (${analytics.topLoadType.percent}%)` : 'Sem dados'} />
            <InsightLine label="Fornecedor mais frequente" value={analytics.topSupplier ? `${analytics.topSupplier.name} (${analytics.topSupplier.total})` : 'Sem dados'} />
            <InsightLine label="Produtividade média" value={`${analytics.averageSchedulesPerDay} agendas por dia com movimento`} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="p-5 xl:col-span-2">
          <header className="mb-5">
            <h2 className="text-base font-semibold text-slate-950">Volume por dia</h2>
            <p className="mt-1 text-sm text-slate-500">Dias com maior concentração de recebimento no período.</p>
          </header>
          <div className="grid gap-3">
            {analytics.dailyVolume.length ? analytics.dailyVolume.map((item) => (
              <ProgressRow key={item.date} label={formatDate(item.date)} value={`${item.total} agendas / ${item.volumes} volumes`} percent={item.percent} tone="sky" />
            )) : <EmptyInline message="Gere um relatório para visualizar a evolução por dia." />}
          </div>
        </Panel>

        <Panel className="p-5">
          <header className="mb-5">
            <h2 className="text-base font-semibold text-slate-950">Ranking de fornecedores</h2>
            <p className="mt-1 text-sm text-slate-500">Maiores movimentações por fornecedor.</p>
          </header>
          <div className="grid gap-3">
            {analytics.topSuppliers.length ? analytics.topSuppliers.map((supplier, index) => (
              <div key={supplier.name} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-950">{index + 1}. {supplier.name}</p>
                  <p className="text-xs text-slate-500">{supplier.volumes} volumes</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                  {supplier.total}
                </span>
              </div>
            )) : <EmptyInline message="Sem fornecedores no período." />}
          </div>
        </Panel>
      </div>

      <Panel className="overflow-hidden">
        <header className="grid gap-3 border-b border-slate-200 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-950">Resultados detalhados</h2>
            <p className="text-sm text-slate-500">Agendamentos retornados pelo relatório com dados operacionais.</p>
          </div>
          <span className="text-sm font-semibold text-slate-500">{report?.items?.length ?? 0} registros</span>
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
                  <th className="px-5 py-3">Itens</th>
                  <th className="px-5 py-3">Doca</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.items.map((schedule) => (
                  <tr key={schedule.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-700">
                      {formatDate(schedule.requested_date)}<br />
                      <span className="text-xs text-slate-500">{schedule.requested_time}</span>
                    </td>
                    <td className="px-5 py-4 font-medium text-slate-950">{schedule.supplier_name}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.order_number}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {schedule.cargo_type}<br />
                      <span className="text-xs text-slate-500">{schedule.load_type}</span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{schedule.quantity_volumes}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.quantity_items}</td>
                    <td className="px-5 py-4 text-slate-600">{schedule.dock ?? 'A definir'}</td>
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

function buildActiveFilters(filters: ReportFilters) {
  const labels: Record<keyof ReportFilters, string> = {
    start_date: 'Início',
    end_date: 'Fim',
    status: 'Status',
    client_id: 'Cliente',
    supplier_name: 'Fornecedor',
    order_number: 'Pedido',
    cargo_type: 'Carga'
  };

  return Object.entries(filters)
    .filter(([, value]) => value)
    .map(([key, value]) => ({ key, label: labels[key as keyof ReportFilters], value }));
}

function buildReportAnalytics(report: ReportData | null) {
  const totals = report?.totals;
  const items = report?.items ?? [];
  const total = totals?.total ?? 0;
  const openCount = (totals?.pending ?? 0) + (totals?.approved ?? 0) + (totals?.checked_in ?? 0) + (totals?.receiving ?? 0);
  const lossCount = (totals?.rejected ?? 0) + (totals?.canceled ?? 0);
  const completionRate = percent(totals?.completed ?? 0, total);
  const lossRate = percent(lossCount, total);
  const rescheduleRate = percent(totals?.rescheduled ?? 0, total);
  const averageVolumes = decimal(totals?.quantity_volumes ?? 0, total);
  const averageItems = decimal(totals?.quantity_items ?? 0, total);
  const uniqueSuppliers = new Set(items.map((item) => item.supplier_name)).size;

  const statusBreakdown = statusOptions.map((status) => {
    const key = status.value.toLowerCase() as Lowercase<ScheduleStatus>;
    const value = totals?.[statusTotalKey[key]] ?? 0;
    return {
      status: status.value,
      label: status.label,
      value,
      percent: percent(value, total),
      tone: statusTone[status.value]
    };
  });

  const daily = Array.from(groupItems(items, (item) => item.requested_date).entries())
    .map(([date, schedules]) => ({
      date,
      total: schedules.length,
      volumes: schedules.reduce((sum, item) => sum + item.quantity_volumes, 0)
    }))
    .sort((a, b) => b.volumes - a.volumes)
    .slice(0, 8);
  const maxDailyVolume = Math.max(...daily.map((item) => item.volumes), 0);
  const dailyVolume = daily.map((item) => ({
    ...item,
    percent: maxDailyVolume ? Math.round((item.volumes / maxDailyVolume) * 100) : 0
  }));

  const suppliers = Array.from(groupItems(items, (item) => item.supplier_name).entries())
    .map(([name, schedules]) => ({
      name,
      total: schedules.length,
      volumes: schedules.reduce((sum, item) => sum + item.quantity_volumes, 0)
    }))
    .sort((a, b) => b.volumes - a.volumes || b.total - a.total)
    .slice(0, 5);

  const loadTypes = Array.from(groupItems(items, (item) => item.load_type).entries())
    .map(([label, schedules]) => ({ label, total: schedules.length, percent: percent(schedules.length, total) }))
    .sort((a, b) => b.total - a.total);

  return {
    completionRate,
    openCount,
    lossCount,
    lossRate,
    rescheduleRate,
    averageVolumes,
    averageItems,
    uniqueSuppliers,
    statusBreakdown,
    dailyVolume,
    peakDay: dailyVolume[0] ?? null,
    topSuppliers: suppliers,
    topSupplier: suppliers[0] ?? null,
    topLoadType: loadTypes[0] ?? null,
    averageSchedulesPerDay: decimal(total, new Set(items.map((item) => item.requested_date)).size)
  };
}

const statusTotalKey: Record<Lowercase<ScheduleStatus>, keyof ReportData['totals']> = {
  pending: 'pending',
  approved: 'approved',
  checked_in: 'checked_in',
  receiving: 'receiving',
  rejected: 'rejected',
  rescheduled: 'rescheduled',
  canceled: 'canceled',
  completed: 'completed',
  no_show: 'no_show'
};

const statusTone: Record<ScheduleStatus, ProgressTone> = {
  PENDING: 'amber',
  APPROVED: 'sky',
  CHECKED_IN: 'sky',
  RECEIVING: 'violet',
  REJECTED: 'red',
  RESCHEDULED: 'slate',
  CANCELED: 'red',
  COMPLETED: 'emerald',
  NO_SHOW: 'amber'
};

type ProgressTone = 'sky' | 'emerald' | 'amber' | 'red' | 'violet' | 'slate';

function groupItems<T>(items: T[], keyFn: (item: T) => string) {
  return items.reduce<Map<string, T[]>>((acc, item) => {
    const key = keyFn(item) || 'Não informado';
    acc.set(key, [...(acc.get(key) ?? []), item]);
    return acc;
  }, new Map());
}

function percent(value: number, total: number) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

function decimal(value: number, total: number) {
  if (!total) return '0';
  return (value / total).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

function MetricCard({
  label,
  value,
  hint,
  icon,
  tone
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: ReactNode;
  tone: 'sky' | 'emerald' | 'amber' | 'red' | 'slate';
}) {
  const tones = {
    sky: 'bg-sky-100 text-sky-800 ring-sky-200',
    emerald: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-100 text-amber-800 ring-amber-200',
    red: 'bg-red-100 text-red-800 ring-red-200',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200'
  };

  return (
    <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
          <strong className="mt-2 block text-2xl font-semibold text-slate-950">{value}</strong>
          <p className="mt-1 truncate text-sm text-slate-500">{hint}</p>
        </div>
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md ring-1 ${tones[tone]}`}>
          {icon}
        </span>
      </div>
    </section>
  );
}

function ProgressRow({ label, value, percent, tone }: { label: string; value: string | number; percent: number; tone: ProgressTone }) {
  const tones: Record<ProgressTone, string> = {
    sky: 'bg-sky-700',
    emerald: 'bg-emerald-600',
    amber: 'bg-amber-500',
    red: 'bg-red-500',
    violet: 'bg-violet-600',
    slate: 'bg-slate-500'
  };

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="shrink-0 text-slate-500">{value} · {percent}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${tones[tone]}`} style={{ width: `${Math.max(percent, percent > 0 ? 4 : 0)}%` }} />
      </div>
    </div>
  );
}

function InsightLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function EmptyInline({ message }: { message: string }) {
  return <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-500">{message}</p>;
}
