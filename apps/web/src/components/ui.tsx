import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash2,
  Clock3,
  Info,
  Loader2,
  RefreshCw,
  XCircle
} from 'lucide-react';
import { forwardRef } from 'react';
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes
} from 'react';
import type { ScheduleStatus } from '../types';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'quiet';
  icon?: ReactNode;
};

const buttonVariants = {
  primary: 'bg-zinc-950 text-white shadow-soft hover:-translate-y-0.5 hover:bg-zinc-800',
  secondary: 'bg-white text-zinc-800 ring-1 ring-zinc-200 hover:-translate-y-0.5 hover:bg-zinc-50',
  danger: 'bg-rose-600 text-white shadow-soft hover:-translate-y-0.5 hover:bg-rose-700',
  ghost: 'text-zinc-700 hover:bg-zinc-100',
  quiet: 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
};

export function Button({ variant = 'primary', icon, className = '', children, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-teal-200 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${buttonVariants[variant]} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg bg-white text-zinc-700 ring-1 ring-zinc-200 transition hover:-translate-y-0.5 hover:bg-zinc-50 focus:outline-none focus:ring-4 focus:ring-teal-200 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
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
    <label className="grid gap-1.5 text-sm font-semibold text-zinc-700">
      <span>{label}</span>
      {children}
      {error ? <span className="text-xs font-semibold text-rose-600">{error}</span> : null}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      className={`h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-100 ${className}`}
      {...props}
    />
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = '', ...props }, ref) {
  return (
    <select
      ref={ref}
      className={`h-11 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100 ${className}`}
      {...props}
    />
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = '', ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={`min-h-28 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-100 ${className}`}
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
    label: 'Aprovado',
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    icon: <CheckCircle2 size={13} aria-hidden="true" />
  },
  REJECTED: {
    label: 'Recusado',
    className: 'bg-rose-50 text-rose-800 ring-rose-200',
    icon: <XCircle size={13} aria-hidden="true" />
  },
  RESCHEDULED: {
    label: 'Remarcado',
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
    icon: <RefreshCw size={13} aria-hidden="true" />
  },
  CANCELED: {
    label: 'Cancelado',
    className: 'bg-zinc-100 text-zinc-700 ring-zinc-200',
    icon: <CircleSlash2 size={13} aria-hidden="true" />
  },
  COMPLETED: {
    label: 'Finalizado',
    className: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
    icon: <CheckCircle2 size={13} aria-hidden="true" />
  }
};

export const statusLabels = Object.fromEntries(
  Object.entries(statusConfig).map(([key, value]) => [key, value.label])
) as Record<ScheduleStatus, string>;

export function StatusBadge({ status }: { status: ScheduleStatus }) {
  const config = statusConfig[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-black ring-1 ${config.className}`}>
      {config.icon}
      {config.label}
    </span>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/80 bg-white/90 shadow-soft ring-1 ring-zinc-200/70 backdrop-blur ${className}`}>
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = 'teal',
  hint
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: 'teal' | 'amber' | 'emerald' | 'rose' | 'indigo' | 'sky' | 'zinc';
  hint?: string;
}) {
  const tones = {
    teal: 'bg-teal-50 text-teal-700 ring-teal-100',
    amber: 'bg-amber-50 text-amber-700 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
    rose: 'bg-rose-50 text-rose-700 ring-rose-100',
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
    sky: 'bg-sky-50 text-sky-700 ring-sky-100',
    zinc: 'bg-zinc-100 text-zinc-700 ring-zinc-200'
  };

  return (
    <Panel className="overflow-hidden p-5 transition hover:-translate-y-1 hover:shadow-xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-black uppercase tracking-[0.08em] text-zinc-500">{label}</p>
          <strong className="mt-3 block text-3xl font-black text-zinc-950">{value}</strong>
          {hint ? <p className="mt-2 text-sm font-semibold text-zinc-500">{hint}</p> : null}
        </div>
        <span className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ring-1 ${tones[tone]}`}>
          {icon}
        </span>
      </div>
    </Panel>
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
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200">
        {icon}
      </span>
      <p className="mt-4 text-sm font-black text-zinc-900">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm font-medium text-zinc-500">{description}</p> : null}
    </div>
  );
}

export function LoadingState({ label = 'Carregando dados...' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 p-5 text-sm font-bold text-zinc-600">
      <Loader2 size={18} className="animate-spin text-teal-700" />
      {label}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-800 ring-1 ring-rose-200">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" />
      {message}
    </div>
  );
}

export function Modal({ children, title, onClose }: { children: ReactNode; title: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <Panel className="max-h-[92vh] w-full max-w-xl overflow-y-auto p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h3 className="text-xl font-black text-zinc-950">{title}</h3>
          <IconButton type="button" aria-label="Fechar modal" onClick={onClose}>
            <XCircle size={18} />
          </IconButton>
        </div>
        {children}
      </Panel>
    </div>
  );
}

export function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <div
      className={`fixed right-4 top-4 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-bold shadow-soft ring-1 ring-white/40 ${
        type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
      }`}
      role="status"
    >
      {message}
    </div>
  );
}
