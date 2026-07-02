import { ArrowLeft, CheckCircle2, Clock, DoorOpen, Maximize2, PackageCheck, ShieldCheck, Truck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { EmptyState, LoadingState } from '../components/ui';
import type { DashboardData, Schedule, ScheduleStatus } from '../types';

const refreshMs = 30000;

const statusColumns: {
  status: ScheduleStatus;
  title: string;
  shortTitle: string;
  description: string;
  icon: typeof Clock;
  tone: 'amber' | 'sky' | 'violet' | 'emerald';
}[] = [
  {
    status: 'APPROVED',
    title: 'Aguardando chegada',
    shortTitle: 'Chegada',
    description: 'Fornecedor autorizado a entrar na operação.',
    icon: ShieldCheck,
    tone: 'amber'
  },
  {
    status: 'CHECKED_IN',
    title: 'Na portaria',
    shortTitle: 'Portaria',
    description: 'Motorista já identificado e aguardando liberação.',
    icon: DoorOpen,
    tone: 'sky'
  },
  {
    status: 'RECEIVING',
    title: 'Em descarga',
    shortTitle: 'Descarga',
    description: 'Carga em recebimento pela equipe operacional.',
    icon: PackageCheck,
    tone: 'violet'
  },
  {
    status: 'COMPLETED',
    title: 'Finalizado',
    shortTitle: 'Finalizado',
    description: 'Recebimento concluído e veículo liberado.',
    icon: CheckCircle2,
    tone: 'emerald'
  }
];

export function OperationTvScreen({
  onError,
  embedded = false
}: {
  onError: (message: string) => void;
  embedded?: boolean;
}) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [browserFullscreen, setBrowserFullscreen] = useState(Boolean(document.fullscreenElement));

  async function loadBoard() {
    try {
      const response = await api.get<DashboardData>('/dashboard');
      setData(response.data);
      setUpdatedAt(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }));
    } catch {
      onError('Nao foi possivel carregar o painel da operacao.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBoard();
    const interval = window.setInterval(loadBoard, refreshMs);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    function syncFullscreenState() {
      setBrowserFullscreen(Boolean(document.fullscreenElement));
    }

    document.addEventListener('fullscreenchange', syncFullscreenState);
    return () => document.removeEventListener('fullscreenchange', syncFullscreenState);
  }, []);

  const board = data?.operational_board ?? [];
  const totals = useMemo(() => {
    return statusColumns.map((column) => ({
      ...column,
      total: board.filter((schedule) => schedule.status === column.status).length
    }));
  }, [board]);
  async function requestBrowserFullscreen() {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
  }

  async function openFullscreenPanel() {
    await requestBrowserFullscreen();
    window.location.hash = '/painel-tv';
  }

  async function exitFullscreenPanel() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    }
    window.history.pushState(null, '', window.location.pathname + window.location.search);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }

  return (
    <main className={embedded ? 'overflow-hidden rounded-md border border-slate-200 bg-slate-50 text-slate-900' : 'min-h-screen overflow-hidden bg-slate-100 text-slate-900'}>
      <section className={embedded ? 'grid gap-4 p-4' : 'grid min-h-screen grid-rows-[auto_auto_1fr] gap-5 p-5'}>
        <header className="grid gap-4 rounded-md border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-center gap-4">
            <span className={embedded ? 'inline-flex h-12 w-12 items-center justify-center rounded-md bg-sky-100 text-sky-800 ring-1 ring-sky-200' : 'inline-flex h-16 w-16 items-center justify-center rounded-md bg-sky-100 text-sky-800 ring-1 ring-sky-200'}>
              <Truck size={32} />
            </span>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-sky-700">Painel TV da operação</p>
              <h1 className={embedded ? 'mt-1 text-2xl font-semibold text-slate-950' : 'mt-1 text-4xl font-semibold text-slate-950'}>Recebimento de fornecedores</h1>
              <p className="mt-1 text-sm text-slate-500">Acompanhe a etapa atual e a próxima ação de cada entrega.</p>
            </div>
          </div>
          <div className="grid gap-3 text-left sm:grid-cols-[auto_auto] sm:items-center lg:text-right">
            <div>
              <p className="text-sm uppercase tracking-[0.16em] text-slate-500">Atualizado</p>
              <p className={embedded ? 'mt-1 text-2xl font-semibold text-slate-950' : 'mt-1 text-4xl font-semibold text-slate-950'}>{updatedAt || '--:--'}</p>
            </div>
            {embedded ? (
              <button
                type="button"
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-sky-800 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 focus:outline-none focus:ring-4 focus:ring-sky-100"
                onClick={openFullscreenPanel}
              >
                <Maximize2 size={16} />
                Tela cheia
              </button>
            ) : (
              <div className="mt-3 flex justify-end gap-2">
                {!browserFullscreen ? (
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-sky-800 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 focus:outline-none focus:ring-4 focus:ring-sky-100"
                    onClick={requestBrowserFullscreen}
                  >
                    <Maximize2 size={16} />
                    Tela cheia total
                  </button>
                ) : null}
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 ring-1 ring-slate-300 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100"
                  onClick={exitFullscreenPanel}
                >
                  <ArrowLeft size={16} />
                  Voltar ao sistema
                </button>
              </div>
            )}
          </div>
        </header>

        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {totals.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.status} className={`rounded-md border p-3 shadow-sm ${toneClasses[item.tone].summary}`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium">{item.shortTitle}</p>
                    <p className="mt-0.5 text-3xl font-semibold">{item.total}</p>
                  </div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/70 ring-1 ring-black/5">
                    <Icon size={20} />
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {loading ? (
          <div className="rounded-md border border-slate-200 bg-white">
            <LoadingState label="Carregando painel da operacao..." />
          </div>
        ) : (
          <div className="grid min-h-0 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {statusColumns.map((column, index) => (
              <StatusColumn
                key={column.status}
                step={index + 1}
                title={column.title}
                description={column.description}
                icon={column.icon}
                tone={column.tone}
                schedules={board.filter((schedule) => schedule.status === column.status)}
                embedded={embedded}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function StatusColumn({
  step,
  title,
  description,
  icon: Icon,
  tone,
  schedules,
  embedded = false
}: {
  step: number;
  title: string;
  description: string;
  icon: typeof Clock;
  tone: 'amber' | 'sky' | 'violet' | 'emerald';
  schedules: Schedule[];
  embedded?: boolean;
}) {
  return (
    <section className="min-h-0 overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm">
      <header className={`border-b px-3 py-2.5 ${toneClasses[tone].header}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-sm font-semibold ring-1 ring-black/5">
              {step}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Icon size={16} />
                <h2 className="text-base font-semibold">{title}</h2>
              </div>
              <p className="mt-0.5 text-xs opacity-80">{description}</p>
            </div>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-sm font-semibold ring-1 ring-black/5">
            {schedules.length}
          </span>
        </div>
      </header>
      <div className={embedded ? 'grid gap-1.5 p-2.5' : 'grid max-h-[calc(100vh-285px)] gap-1.5 overflow-y-auto p-2.5'}>
        {schedules
          .slice()
          .sort((a, b) => a.requested_time.localeCompare(b.requested_time))
          .map((schedule) => (
            <TvScheduleCard key={schedule.id} schedule={schedule} tone={tone} />
          ))}
        {schedules.length === 0 ? (
          <EmptyState title="Sem fornecedores" description="Nenhum fornecedor nesta etapa." icon={<Clock size={22} />} />
        ) : null}
      </div>
    </section>
  );
}

function TvScheduleCard({ schedule, tone }: { schedule: Schedule; tone: 'amber' | 'sky' | 'violet' | 'emerald' }) {
  return (
    <article className="rounded-md border border-slate-200 bg-white p-2 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-semibold text-slate-950">{schedule.supplier_name}</p>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ${toneClasses[tone].action}`}>
          {schedule.requested_time}
        </span>
      </div>

      <div className="mt-1 grid grid-cols-[0.85fr_0.65fr_1fr_0.8fr] gap-1">
        <OperationalChip label="Doca" value={schedule.dock ?? 'A definir'} highlight tone={tone} />
        <OperationalChip label="Vol." value={String(schedule.quantity_volumes)} highlight tone={tone} />
        <OperationalChip label="Placa" value={schedule.vehicle_plate ?? 'Aguard.'} />
        <OperationalChip label="Carga" value={schedule.load_type} />
      </div>
    </article>
  );
}

function OperationalChip({
  label,
  value,
  highlight = false,
  tone = 'sky'
}: {
  label: string;
  value: string;
  highlight?: boolean;
  tone?: 'amber' | 'sky' | 'violet' | 'emerald';
}) {
  return (
    <div className={`min-w-0 rounded-md px-1.5 py-1 ring-1 ${highlight ? toneClasses[tone].info : 'bg-slate-50 ring-slate-200'}`}>
      <p className="text-[8px] font-semibold uppercase tracking-[0.04em] text-slate-500">{label}</p>
      <p className={highlight ? 'truncate text-xs font-semibold' : 'truncate text-[11px] font-semibold text-slate-800'}>
        {value}
      </p>
    </div>
  );
}

const toneClasses = {
  amber: {
    summary: 'border-amber-200 bg-amber-50 text-amber-900',
    header: 'border-amber-200 bg-amber-50 text-amber-950',
    action: 'bg-amber-50 text-amber-900 ring-amber-200',
    info: 'bg-amber-50 text-amber-900 ring-amber-200'
  },
  sky: {
    summary: 'border-sky-200 bg-sky-50 text-sky-900',
    header: 'border-sky-200 bg-sky-50 text-sky-950',
    action: 'bg-sky-50 text-sky-900 ring-sky-200',
    info: 'bg-sky-50 text-sky-900 ring-sky-200'
  },
  violet: {
    summary: 'border-violet-200 bg-violet-50 text-violet-900',
    header: 'border-violet-200 bg-violet-50 text-violet-950',
    action: 'bg-violet-50 text-violet-900 ring-violet-200',
    info: 'bg-violet-50 text-violet-900 ring-violet-200'
  },
  emerald: {
    summary: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    header: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    action: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
    info: 'bg-emerald-50 text-emerald-900 ring-emerald-200'
  }
};
