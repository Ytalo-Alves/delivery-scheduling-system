import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { AcessoCentralIcon } from '../components/AcessoCentralIcon.js';
import { appConfig } from '../config/appConfig.js';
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
  const [showPassword, setShowPassword] = useState(false);
  const emailId = useId();
  const passwordId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();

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
    <main className="flex min-h-screen min-w-[1000px] items-center justify-center bg-slate-100 px-8 py-10 text-slate-800">
      <section className="w-96 rounded-md border border-slate-300 bg-white shadow-sm">
        <div className="border-b border-slate-300 px-6 py-5">
          <div className="flex items-center gap-3">
            <AcessoCentralIcon tone="mark" className="h-11 w-11 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-base font-semibold text-sky-900">{appConfig.name}</p>
              <p className="text-xs text-slate-500">Acesso ao sistema</p>
            </div>
          </div>
        </div>

        <form className="grid gap-4 px-6 py-6" onSubmit={handleSubmit(submit)} noValidate>
          <div className="grid gap-1.5">
            <label htmlFor={emailId} className="text-sm font-medium text-slate-800">
              Email
            </label>
            <input
              id={emailId}
              className="h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-700 focus:ring-4 focus:ring-sky-100"
              type="email"
              autoComplete="email"
              placeholder="usuario@empresa.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? emailErrorId : undefined}
              {...register('email')}
            />
            {errors.email?.message ? (
              <span id={emailErrorId} className="text-xs font-medium text-red-700">
                {errors.email.message}
              </span>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={passwordId} className="text-sm font-medium text-slate-800">
              Senha
            </label>
            <div className="flex h-11 rounded-md border border-slate-300 bg-white transition focus-within:border-sky-700 focus-within:ring-4 focus-within:ring-sky-100">
              <input
                id={passwordId}
                className="min-w-0 flex-1 rounded-md bg-transparent px-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Senha"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? passwordErrorId : undefined}
                {...register('password')}
              />
              <button
                type="button"
                className="inline-flex w-11 items-center justify-center rounded-r-md text-slate-500 transition hover:bg-slate-100 hover:text-sky-900 focus:outline-none focus:ring-4 focus:ring-sky-100"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
            {errors.password?.message ? (
              <span id={passwordErrorId} className="text-xs font-medium text-red-700">
                {errors.password.message}
              </span>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="login-submit mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Entrando...' : 'Entrar'}
            {isSubmitting ? null : <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>

        <div className="flex items-center gap-2 border-t border-slate-300 bg-slate-50 px-6 py-4 text-xs text-slate-500">
          <LockKeyhole size={14} aria-hidden="true" />
          <span>Acesso restrito</span>
        </div>
      </section>
    </main>
  );
}
