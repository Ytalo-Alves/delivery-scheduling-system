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
    <main className="min-h-screen bg-[radial-gradient(circle_at_15%_10%,rgba(20,184,166,0.22),transparent_28%),radial-gradient(circle_at_88%_18%,rgba(99,102,241,0.16),transparent_26%),linear-gradient(135deg,#f8fafc,#eef2f7)] px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1fr_420px]">
        <section className="max-w-2xl">
          <div className="mb-6 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-950 text-teal-300 shadow-soft">
            <Truck size={28} />
          </div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-black uppercase tracking-[0.14em] text-teal-800 ring-1 ring-teal-100">
            <Route size={14} />
            Plataforma operacional
          </p>
          <h1 className="text-4xl font-black tracking-normal text-zinc-950 sm:text-6xl">
            Sistema de Agendamento de Entregas
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-zinc-600">
            Controle centralizado para docas, fornecedores, pedidos e janelas de entrega em operacoes de distribuicao.
          </p>
          <div className="mt-8 grid gap-3 text-sm font-bold text-zinc-700 sm:grid-cols-3">
            <span className="flex items-center gap-2 rounded-2xl bg-white/80 px-4 py-3 ring-1 ring-zinc-200"><ShieldCheck size={17} /> Acesso por perfil</span>
            <span className="flex items-center gap-2 rounded-2xl bg-white/80 px-4 py-3 ring-1 ring-zinc-200"><CalendarCheck size={17} /> Agenda auditavel</span>
            <span className="flex items-center gap-2 rounded-2xl bg-white/80 px-4 py-3 ring-1 ring-zinc-200"><Route size={17} /> Fluxo operacional</span>
          </div>
        </section>

        <Panel className="p-6">
          <div className="mb-6">
            <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <LockKeyhole size={22} />
            </div>
            <h2 className="text-2xl font-black text-zinc-950">Entrar</h2>
            <p className="mt-1 text-sm font-semibold text-zinc-500">Use seu acesso corporativo para continuar.</p>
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
        </Panel>
      </div>
    </main>
  );
}
