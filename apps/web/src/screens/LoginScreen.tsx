import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCheck, LockKeyhole, Route, ShieldCheck, Truck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel } from '../components/ui';
import type { User } from '../types';

const loginSchema = z.object({
  email: z.string().email('Email invalido'),
  password: z.string().min(1, 'Informe a senha')
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginScreen({
  onLogin,
  onError
}: {
  onLogin: (token: string, user: User) => void;
  onError: (message: string) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema)
  });

  async function submit(data: LoginForm) {
    try {
      const response = await api.post<{ token: string; user: User }>('/auth/login', data);
      onLogin(response.data.token, response.data.user);
    } catch (error) {
      onError(getApiError(error));
    }
  }

  return (
    <main className="min-h-screen bg-[#eef1f6] p-4">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-7xl overflow-hidden rounded-[32px] bg-white shadow-2xl shadow-slate-200/70 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="relative flex min-h-[560px] flex-col justify-between bg-slate-950 p-8 text-white lg:p-12">
          <div>
            <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-950">
              <Truck size={28} />
            </div>
            <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-slate-300 ring-1 ring-white/10">
              <Route size={14} />
              DockFlow
            </p>
            <h1 className="mt-5 max-w-2xl text-5xl font-semibold tracking-[-0.06em] text-white sm:text-6xl">
              Controle de entregas sem fila perdida.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              Agende, aprove e acompanhe janelas de recebimento com uma mesa operacional feita para velocidade.
            </p>
          </div>
          <div className="grid gap-3 text-sm font-medium text-slate-200 sm:grid-cols-3">
            <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><ShieldCheck size={17} /> Perfis</span>
            <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><CalendarCheck size={17} /> Agenda</span>
            <span className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/10"><Route size={17} /> Decisao</span>
          </div>
        </section>

        <Panel className="flex items-center border-0 p-8 shadow-none lg:p-12">
          <div className="w-full">
          <div className="mb-6">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 ring-1 ring-slate-200">
              <LockKeyhole size={22} />
            </div>
            <h2 className="text-3xl font-semibold tracking-[-0.04em] text-slate-950">Acessar operacao</h2>
            <p className="mt-2 text-sm text-slate-500">Use seu login corporativo para abrir a mesa de agendamentos.</p>
          </div>

          <form className="grid gap-4" onSubmit={handleSubmit(submit)}>
            <Field label="Email" error={errors.email?.message}>
              <Input type="email" autoComplete="email" {...register('email')} />
            </Field>
            <Field label="Senha" error={errors.password?.message}>
              <Input type="password" autoComplete="current-password" {...register('password')} />
            </Field>
            <Button type="submit" disabled={isSubmitting} className="mt-2 w-full">
              {isSubmitting ? 'Validando...' : 'Acessar sistema'}
            </Button>
          </form>
          </div>
        </Panel>
      </div>
    </main>
  );
}
