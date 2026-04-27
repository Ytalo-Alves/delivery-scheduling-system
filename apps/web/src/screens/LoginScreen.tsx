import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole, Truck } from 'lucide-react';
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
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,#ccfbf1,transparent_32%),linear-gradient(135deg,#fafafa,#f4f4f5)] px-4 py-8">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-8 lg:grid-cols-[1fr_420px]">
        <section className="max-w-2xl">
          <div className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-lg bg-zinc-950 text-white">
            <Truck size={28} />
          </div>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Sistema de Agendamento de Entregas
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-zinc-600">
            Controle centralizado para docas, fornecedores, pedidos e janelas de entrega em operacoes de distribuicao.
          </p>
          <div className="mt-8 grid gap-3 text-sm font-semibold text-zinc-700 sm:grid-cols-3">
            <span className="rounded-md bg-white px-4 py-3 ring-1 ring-zinc-200">JWT + RBAC</span>
            <span className="rounded-md bg-white px-4 py-3 ring-1 ring-zinc-200">Historico auditavel</span>
            <span className="rounded-md bg-white px-4 py-3 ring-1 ring-zinc-200">Relatorios CSV</span>
          </div>
        </section>

        <Panel className="p-6">
          <div className="mb-6">
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-md bg-teal-50 text-teal-700">
              <LockKeyhole size={22} />
            </div>
            <h2 className="text-2xl font-bold text-zinc-950">Entrar</h2>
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
