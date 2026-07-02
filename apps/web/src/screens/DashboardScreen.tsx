import { CalendarDays, ClipboardList, Clock3, PackageCheck, Truck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, getApiError } from '../api';
import { EmptyState, LoadingSkeleton, Modal, Panel, StatusBadge } from '../components/ui';
import type { DashboardData, Schedule } from '../types';
import { formatDate } from '../utils';

type DetailModal = {
  title: string;
  description: string;
  items: DetailItem[];
} | null;

type DetailItem = {
  title: string;
  meta: string;
  value?: string;
  schedule?: Schedule;
};

export function DashboardScreen({
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<DetailModal>(null);

  async function loadDashboard() {
    setLoading(true);
    try {
      const response = await api.get<DashboardData>('/dashboard');
      setData(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-40 animate-pulse rounded-md bg-white ring-1 ring-slate-200" />
          ))}
        </div>
        <Panel><LoadingSkeleton rows={6} /></Panel>
      </div>
    );
  }

  const dashboard = data;
  if (!dashboard) return null;

  const todaySchedules = dashboard.detail_lists.today_schedules;
  const todayAnalytics = buildTodayAnalytics(todaySchedules);
  const nextTodaySchedules = todaySchedules
    .slice()
    .sort((a, b) => a.requested_time.localeCompare(b.requested_time))
    .slice(0, 5);

  const cards = [
    {
      title: 'Agendas hoje',
      value: todayAnalytics.total,
      hint: 'Total de solicitações previstas para hoje',
      context: `${todayAnalytics.uniqueSuppliers} fornecedores envolvidos`,
      icon: <CalendarDays size={22} />,
      tone: 'cyan',
      onClick: () =>
        setDetail({
          title: 'Agendas previstas para hoje',
          description: 'Lista simples das entregas com janela no dia.',
          items: todaySchedules.map(scheduleItem)
        })
    },
    {
      title: 'Pendentes hoje',
      value: todayAnalytics.pending,
      hint: 'Solicitações que ainda precisam de validação',
      context: `${todayAnalytics.pendingPercent}% da agenda do dia`,
      icon: <ClipboardList size={22} />,
      tone: 'amber',
      onClick: () =>
        setDetail({
          title: 'Pendências de hoje',
          description: 'Solicitações do dia que ainda precisam de aprovação ou ação.',
          items: todaySchedules.filter((schedule) => schedule.status === 'PENDING').map(scheduleItem)
        })
    },
    {
      title: 'Em operação',
      value: todayAnalytics.inOperation,
      hint: 'Confirmadas, na portaria ou em recebimento',
      context: `${todayAnalytics.inReceiving} recebendo agora`,
      icon: <Truck size={22} />,
      tone: 'blue',
      onClick: () =>
        setDetail({
          title: 'Agendas em operação hoje',
          description: 'Entregas confirmadas, na portaria ou em processo de recebimento.',
          items: todaySchedules.filter((schedule) => ['APPROVED', 'CHECKED_IN', 'RECEIVING'].includes(schedule.status)).map(scheduleItem)
        })
    },
    {
      title: 'Finalizadas hoje',
      value: todayAnalytics.completed,
      hint: `${todayAnalytics.completedVolumes} volumes recebidos`,
      context: `${todayAnalytics.completedItems} itens concluídos`,
      icon: <PackageCheck size={22} />,
      tone: 'emerald',
      onClick: () =>
        setDetail({
          title: 'Recebimentos finalizados hoje',
          description: 'Entregas do dia já finalizadas e contabilizadas.',
          items: todaySchedules.filter((schedule) => schedule.status === 'COMPLETED').map((schedule) => ({
            ...scheduleItem(schedule),
            value: `${schedule.quantity_volumes} volumes / ${schedule.quantity_items} itens`
          }))
        })
    }
  ] as const;

  return (
    <div className="grid gap-6">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <MetricCard key={card.title} {...card} />
        ))}
      </div>

      <Panel className="overflow-hidden">
        <header className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-950">Resumo do dia</h2>
          <p className="text-sm text-slate-500">Informações resumidas para acompanhar a operação de hoje.</p>
        </header>
        <div className="p-5">
          <TodaySummaryPanel analytics={todayAnalytics} schedules={nextTodaySchedules} />
        </div>
      </Panel>

      {detail ? (
        <Modal title={detail.title} onClose={() => setDetail(null)} size="lg">
          <p className="-mt-2 mb-4 text-sm text-slate-500">{detail.description}</p>
          <div className="grid gap-2">
            {detail.items.map((item, index) => (
              <article key={`${item.title}-${index}`} className="rounded-md border border-slate-200 bg-white p-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-slate-950">{item.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{item.meta}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.schedule ? <StatusBadge status={item.schedule.status} /> : null}
                    {item.value ? <span className="text-sm font-semibold text-sky-700">{item.value}</span> : null}
                  </div>
                </div>
              </article>
            ))}
            {detail.items.length === 0 ? (
              <EmptyState title="Sem itens para listar" description="Nenhum registro encontrado para este indicador." />
            ) : null}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function MetricCard({
  title,
  value,
  hint,
  context,
  icon,
  tone,
  onClick
}: {
  title: string;
  value: ReactNode;
  hint: string;
  context: string;
  icon: ReactNode;
  tone: 'cyan' | 'blue' | 'emerald' | 'amber';
  onClick: () => void;
}) {
  const tones = {
    cyan: {
      icon: 'bg-sky-100 text-sky-800 ring-sky-200',
      accent: 'text-sky-700'
    },
    blue: {
      icon: 'bg-blue-100 text-blue-800 ring-blue-200',
      accent: 'text-blue-700'
    },
    emerald: {
      icon: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
      accent: 'text-emerald-700'
    },
    amber: {
      icon: 'bg-amber-100 text-amber-800 ring-amber-200',
      accent: 'text-amber-700'
    }
  };
  const selectedTone = tones[tone];

  return (
    <button
      type="button"
      className="rounded-md border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100"
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <strong className="mt-1 block text-3xl font-semibold text-slate-950">{value}</strong>
        </div>
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md ring-1 ${selectedTone.icon}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-600">{hint}</p>
      <p className={`mt-1 text-xs font-semibold ${selectedTone.accent}`}>{context}</p>
    </button>
  );
}

function TodaySummaryPanel({ analytics, schedules }: { analytics: TodayAnalytics; schedules: Schedule[] }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1.2fr]">
      <div className="grid grid-cols-2 gap-3 self-start">
        <SummaryTile label="Volumes previstos" value={analytics.totalVolumes} />
        <SummaryTile label="Itens previstos" value={analytics.totalItems} />
        <SummaryTile label="Fornecedores" value={analytics.uniqueSuppliers} />
        <SummaryTile label="Docas definidas" value={analytics.assignedDocks} />
      </div>
      <div className="grid content-start gap-3">
        <SummaryLine icon={<Users size={18} />} label="Fornecedor com mais entregas" value={analytics.topSupplier ?? 'Sem agenda hoje'} />
        <SummaryLine icon={<Truck size={18} />} label="Tipo de carga predominante" value={analytics.topLoadType ?? 'Sem agenda hoje'} />
        <SummaryLine icon={<PackageCheck size={18} />} label="Volumes finalizados" value={`${analytics.completedVolumes} recebidos`} />
      </div>
      <div className="rounded-md border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2.5">
          <p className="text-sm font-semibold text-slate-950">Próximas agendas de hoje</p>
          <Clock3 size={17} className="text-slate-400" />
        </div>
        <div className="divide-y divide-slate-100">
          {schedules.map((schedule) => (
            <div key={schedule.id} className="grid gap-2 px-3 py-2.5 sm:grid-cols-[72px_1fr_auto] sm:items-center">
              <span className="text-sm font-semibold text-slate-950">{schedule.requested_time}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">{schedule.supplier_name}</p>
                <p className="truncate text-xs text-slate-500">Pedido {schedule.order_number} · {schedule.quantity_volumes} volumes</p>
              </div>
              <StatusBadge status={schedule.status} />
            </div>
          ))}
          {schedules.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-slate-500">Nenhuma agenda prevista para hoje.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function SummaryLine({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-3">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-950">{value}</p>
      </div>
    </div>
  );
}

function scheduleItem(schedule: Schedule): DetailItem {
  return {
    title: schedule.supplier_name,
    meta: `${formatDate(schedule.requested_date)} ${schedule.requested_time} - Pedido ${schedule.order_number}`,
    schedule
  };
}

type TodayAnalytics = ReturnType<typeof buildTodayAnalytics>;

function buildTodayAnalytics(schedules: Schedule[]) {
  const total = schedules.length;
  const pending = countByStatus(schedules, 'PENDING');
  const approved = countByStatus(schedules, 'APPROVED');
  const checkedIn = countByStatus(schedules, 'CHECKED_IN');
  const inReceiving = countByStatus(schedules, 'RECEIVING');
  const completed = countByStatus(schedules, 'COMPLETED');
  const inOperation = approved + checkedIn + inReceiving;
  const completedSchedules = schedules.filter((schedule) => schedule.status === 'COMPLETED');
  const totalVolumes = schedules.reduce((sum, schedule) => sum + schedule.quantity_volumes, 0);
  const totalItems = schedules.reduce((sum, schedule) => sum + schedule.quantity_items, 0);

  return {
    total,
    pending,
    pendingPercent: percent(pending, total),
    inOperation,
    inReceiving,
    completed,
    completedVolumes: completedSchedules.reduce((sum, schedule) => sum + schedule.quantity_volumes, 0),
    completedItems: completedSchedules.reduce((sum, schedule) => sum + schedule.quantity_items, 0),
    totalVolumes,
    totalItems,
    uniqueSuppliers: new Set(schedules.map((schedule) => schedule.supplier_name)).size,
    assignedDocks: new Set(schedules.map((schedule) => schedule.dock).filter(Boolean)).size,
    topSupplier: topGroupedLabel(schedules, (schedule) => schedule.supplier_name),
    topLoadType: topGroupedLabel(schedules, (schedule) => schedule.load_type)
  };
}

function countByStatus(schedules: Schedule[], status: Schedule['status']) {
  return schedules.filter((schedule) => schedule.status === status).length;
}

function percent(value: number, total: number) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

function topGroupedLabel(schedules: Schedule[], keyFn: (schedule: Schedule) => string | null) {
  const grouped = schedules.reduce<Map<string, number>>((acc, schedule) => {
    const key = keyFn(schedule) || 'Não informado';
    acc.set(key, (acc.get(key) ?? 0) + 1);
    return acc;
  }, new Map());
  const [label, total] = Array.from(grouped.entries()).sort((a, b) => b[1] - a[1])[0] ?? [];
  return label ? `${label} (${total})` : null;
}
