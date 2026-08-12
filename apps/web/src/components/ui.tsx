import { AlertTriangle, CheckCircle2, CircleSlash2, Clock3, DoorOpen, Filter, Info, Loader2, PackageCheck, RefreshCw, X, XCircle } from 'lucide-react';
import { forwardRef, useEffect } from 'react';
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes
} from 'react';
import type { ScheduleStatus } from '../types';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'quiet';
  icon?: ReactNode;
  loading?: boolean;
};

const buttonVariants = {
  primary: 'bg-sky-800 text-white shadow-sm shadow-sky-950/20 hover:bg-sky-700',
  secondary: 'bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50',
  danger: 'bg-red-500 text-white shadow-sm shadow-red-950/30 hover:bg-red-400',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
  quiet: 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-950'
};

export function Button({ variant = 'primary', icon, loading = false, className = '', children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-3.5 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants[variant]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function IconButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex h-10 w-10 items-center justify-center rounded-md bg-white text-slate-600 ring-1 ring-slate-300 transition hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  error,
  children
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error ? <span className="text-xs font-medium text-red-600">{error}</span> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-700 focus:ring-4 focus:ring-sky-100 ${className}`}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = '', ...props }, ref) {
  return (
    <select
      ref={ref}
      className={`h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-sky-700 focus:ring-4 focus:ring-sky-100 ${className}`}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = '', ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={`min-h-28 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-700 focus:ring-4 focus:ring-sky-100 ${className}`}
      {...props}
    />
  );
});

const statusConfig: Record<ScheduleStatus, { label: string; className: string; icon: ReactNode }> = {
  PENDING: {
    label: 'Pendente',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
    icon: <Clock3 size={13} aria-hidden="true" />
  },
  APPROVED: {
    label: 'Confirmado',
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    icon: <CheckCircle2 size={13} aria-hidden="true" />
  },
  CHECKED_IN: {
    label: 'Na portaria',
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
    icon: <DoorOpen size={13} aria-hidden="true" />
  },
  RECEIVING: {
    label: 'Recebendo',
    className: 'bg-violet-50 text-violet-800 ring-violet-200',
    icon: <PackageCheck size={13} aria-hidden="true" />
  },
  REJECTED: {
    label: 'Recusado',
    className: 'bg-red-50 text-red-800 ring-red-200',
    icon: <XCircle size={13} aria-hidden="true" />
  },
  RESCHEDULED: {
    label: 'Remarcado',
    className: 'bg-red-50 text-red-800 ring-red-200',
    icon: <RefreshCw size={13} aria-hidden="true" />
  },
  CANCELED: {
    label: 'Cancelado',
    className: 'bg-red-50 text-red-800 ring-red-200',
    icon: <CircleSlash2 size={13} aria-hidden="true" />
  },
  COMPLETED: {
    label: 'Finalizado',
    className: 'bg-teal-50 text-teal-800 ring-teal-200',
    icon: <CheckCircle2 size={13} aria-hidden="true" />
  },
  NO_SHOW: {
    label: 'No-show',
    className: 'bg-orange-50 text-orange-800 ring-orange-200',
    icon: <AlertTriangle size={13} aria-hidden="true" />
  }
};

export const statusLabels = Object.fromEntries(
  Object.entries(statusConfig).map(([key, value]) => [key, value.label])
) as Record<ScheduleStatus, string>;

export function StatusBadge({ status }: { status: ScheduleStatus }) {
  const config = statusConfig[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${config.className}`}>
      {config.icon}
      {config.label}
    </span>
  );
}

export function Panel({ children, className = '', ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return (
    <section className={`rounded-md border border-slate-200 bg-white shadow-sm ${className}`} {...props}>
      {children}
    </section>
  );
}

export const Card = Panel;

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 ${className}`}>
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'blue',
  hint
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: 'blue' | 'amber' | 'green' | 'red' | 'slate';
  hint?: string;
}) {
  const tones = {
    blue: 'bg-cyan-400/10 text-cyan-200 ring-cyan-400/25',
    amber: 'bg-amber-400/10 text-amber-200 ring-amber-400/25',
    green: 'bg-emerald-400/10 text-emerald-200 ring-emerald-400/25',
    red: 'bg-red-400/10 text-red-200 ring-red-400/25',
    slate: 'bg-slate-800 text-slate-300 ring-slate-800'
  };

  return (
    <section className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[13px] font-medium text-slate-500">{label}</p>
          <strong className="mt-2 block text-3xl font-semibold text-slate-50">{value}</strong>
          {hint ? <p className="mt-1 text-[13px] text-slate-500">{hint}</p> : null}
        </div>
        <span className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${tones[tone]}`}>
          {icon}
        </span>
      </div>
    </section>
  );
}

export function EmptyState({
  title,
  description,
  icon = <Info size={22} />
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="grid place-items-center px-5 py-12 text-center">
      <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-500 ring-1 ring-slate-200">
        {icon}
      </span>
      <p className="mt-4 text-sm font-semibold text-slate-900">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p> : null}
    </div>
  );
}

export function LoadingState({ label = 'Carregando dados...' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 p-5 text-sm font-medium text-slate-500">
      <Loader2 size={18} className="animate-spin text-sky-700" />
      {label}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-3 p-5" aria-label="Carregando">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-md bg-slate-100" />
      ))}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-lg bg-red-400/10 p-4 text-sm font-medium text-red-200 ring-1 ring-red-400/25">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      {message}
    </div>
  );
}

export function Modal({
  children,
  title,
  onClose,
  size = 'md'
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl'
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={onClose}
    >
      <Panel
        className={`max-h-[92vh] w-full ${sizes[size]} overflow-y-auto p-5 shadow-xl shadow-slate-950/10`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold text-slate-950">{title}</h3>
          <IconButton type="button" aria-label="Fechar modal" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        {children}
      </Panel>
    </div>
  );
}

export function FilterButton({
  activeCount,
  onClick,
  label = 'Filtros'
}: {
  activeCount: number;
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button type="button" variant="secondary" icon={<Filter size={16} />} onClick={onClick}>
      {label}
      {activeCount > 0 ? (
        <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">{activeCount}</span>
      ) : null}
    </Button>
  );
}

export function FilterDrawer({
  title,
  description,
  children,
  onClose,
  onApply,
  onClear,
  loading = false
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
  loading?: boolean;
}) {
  return (
    <Modal title={title} onClose={onClose} size="lg">
      {description ? <p className="-mt-2 mb-5 text-sm text-slate-600">{description}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
      <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-between">
        <Button type="button" variant="ghost" onClick={onClear}>
          Limpar filtros
        </Button>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Fechar
          </Button>
          <Button type="button" loading={loading} onClick={onApply}>
            Aplicar filtros
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ActiveFilters({
  filters,
  onRemove,
  onClear
}: {
  filters: { key: string; label: string; value: string }[];
  onRemove: (key: string) => void;
  onClear: () => void;
}) {
  if (!filters.length) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {filters.map((filter) => (
        <button
          key={filter.key}
          type="button"
          className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-200"
          onClick={() => onRemove(filter.key)}
        >
          {filter.label}: {filter.value}
          <X size={12} />
        </button>
      ))}
      <Button type="button" variant="ghost" className="min-h-8 px-2.5 py-1 text-xs" onClick={onClear}>
        Limpar
      </Button>
    </div>
  );
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Voltar',
  danger = false,
  onConfirm,
  onClose
}: {
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-sm text-slate-600">{description}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{cancelLabel}</Button>
        <Button type="button" variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}

export function Table({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-x-auto ${className}`}>
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <div
      className={`fixed right-4 top-4 z-50 max-w-sm rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ring-1 ring-white/40 ${
        type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'
      }`}
      role="status"
    >
      {message}
    </div>
  );
}
