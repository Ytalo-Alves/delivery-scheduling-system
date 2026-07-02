import { zodResolver } from '@hookform/resolvers/zod';
import { Power, Search, ShieldCheck, UserCheck, UserPlus, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, Select } from '../components/ui';
import type { Role, User } from '../types';

const userSchema = z.object({
  name: z.string().min(2, 'Informe o nome'),
  email: z.string().email('Email invalido'),
  password: z.string().min(8, 'Minimo de 8 caracteres'),
  role: z.enum(['ADMIN', 'USER', 'CLIENT'])
});

type UserForm = z.infer<typeof userSchema>;

const roleLabels: Record<Role, string> = {
  ADMIN: 'Admin',
  USER: 'Operador',
  CLIENT: 'Cliente'
};

export function UsersScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusAction, setStatusAction] = useState<{ type: 'activate' | 'deactivate'; user: User } | null>(null);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: { role: 'CLIENT' }
  });

  async function load() {
    setLoading(true);
    try {
      const response = await api.get<User[]>('/users');
      setUsers(response.data);
    } catch (error) {
      onError(getApiError(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submit(data: UserForm) {
    try {
      await api.post('/users', data);
      reset({ role: 'CLIENT', name: '', email: '', password: '' });
      setCreating(false);
      onSuccess('Usuario criado.');
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  async function deactivate(user: User) {
    try {
      await api.patch(`/users/${user.id}/deactivate`);
      onSuccess('Usuario desativado.');
      setStatusAction(null);
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  async function activate(user: User) {
    try {
      await api.patch(`/users/${user.id}/activate`);
      onSuccess('Usuario ativado.');
      setStatusAction(null);
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  const filteredUsers = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return users;

    return users.filter((user) =>
      [user.name, user.email, roleLabels[user.role], user.role].join(' ').toLowerCase().includes(value)
    );
  }, [query, users]);

  const activeUsers = users.filter((user) => user.is_active).length;
  const inactiveUsers = users.length - activeUsers;
  const clientUsers = users.filter((user) => user.role === 'CLIENT').length;
  const operationUsers = users.filter((user) => user.role !== 'CLIENT').length;

  return (
    <div className="grid gap-6">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <UserMetric label="Usuários" value={users.length} hint="Total cadastrado" icon={<Users size={18} />} tone="sky" />
        <UserMetric label="Ativos" value={activeUsers} hint="Com acesso liberado" icon={<UserCheck size={18} />} tone="emerald" />
        <UserMetric label="Operação" value={operationUsers} hint="Admins e operadores" icon={<ShieldCheck size={18} />} tone="amber" />
        <UserMetric label="Clientes" value={clientUsers} hint={`${inactiveUsers} inativo(s)`} icon={<Users size={18} />} tone="slate" />
      </section>

      <Panel className="overflow-hidden">
        <header className="grid gap-4 border-b border-slate-200 px-5 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-sky-100 text-sky-800 ring-1 ring-sky-200">
              <Users size={20} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-950">Usuários</h2>
              <p className="mt-1 text-sm text-slate-600">Cadastro, status e perfil de acesso.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Button type="button" icon={<UserPlus size={16} />} onClick={() => setCreating(true)}>
              Novo usuário
            </Button>
          </div>
        </header>

        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="relative max-w-xl">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              className="w-full pl-9"
              placeholder="Buscar por nome, email ou perfil"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <LoadingState label="Carregando usuários..." />
        ) : filteredUsers.length ? (
          <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead>
                <tr>
                  <th className="px-5 py-3">Nome</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Perfil</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-950">{user.name}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{user.email}</td>
                    <td className="px-5 py-4">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="px-5 py-4">
                      <UserStatusBadge active={user.is_active} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      {user.is_active ? (
                        <Button
                          type="button"
                          variant="secondary"
                          icon={<Power size={16} />}
                          onClick={() => setStatusAction({ type: 'deactivate', user })}
                        >
                          Desativar
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          icon={<UserCheck size={16} />}
                          onClick={() => setStatusAction({ type: 'activate', user })}
                        >
                          Ativar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <EmptyState
            title={users.length ? 'Nenhum usuário encontrado' : 'Nenhum usuário cadastrado'}
            description={users.length ? 'Ajuste a busca para localizar outro cadastro.' : 'Novos usuários criados aparecerão nesta lista.'}
            icon={<ShieldCheck size={22} />}
          />
        )}
      </Panel>
      {creating ? (
        <Modal title="Novo usuário" onClose={() => setCreating(false)}>
          <form className="grid gap-4" onSubmit={handleSubmit(submit)}>
            <Field label="Nome" error={errors.name?.message}>
              <Input {...register('name')} />
            </Field>
            <Field label="Email" error={errors.email?.message}>
              <Input type="email" {...register('email')} />
            </Field>
            <Field label="Senha" error={errors.password?.message}>
              <Input type="password" {...register('password')} />
            </Field>
            <Field label="Perfil" error={errors.role?.message}>
              <Select {...register('role')}>
                <option value="CLIENT">Cliente</option>
                <option value="USER">Operador</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </Field>
            <div className="mt-2 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)}>Voltar</Button>
              <Button type="submit" disabled={isSubmitting}>Criar usuário</Button>
            </div>
          </form>
        </Modal>
      ) : null}
      {statusAction ? (
        <Modal title={statusAction.type === 'activate' ? 'Ativar usuário' : 'Desativar usuário'} onClose={() => setStatusAction(null)}>
          <p className="text-sm text-slate-600">
            Confirmar {statusAction.type === 'activate' ? 'ativação' : 'desativação'} de{' '}
            <strong className="font-semibold text-slate-950">{statusAction.user.name}</strong>?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setStatusAction(null)}>Voltar</Button>
            {statusAction.type === 'activate' ? (
              <Button type="button" icon={<UserCheck size={16} />} onClick={() => activate(statusAction.user)}>Ativar</Button>
            ) : (
              <Button type="button" variant="danger" icon={<Power size={16} />} onClick={() => deactivate(statusAction.user)}>Desativar</Button>
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function UserMetric({
  label,
  value,
  hint,
  icon,
  tone
}: {
  label: string;
  value: number;
  hint: string;
  icon: ReactNode;
  tone: 'sky' | 'emerald' | 'amber' | 'slate';
}) {
  const tones = {
    sky: 'bg-sky-100 text-sky-800 ring-sky-200',
    emerald: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    amber: 'bg-amber-100 text-amber-800 ring-amber-200',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200'
  };

  return (
    <section className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <strong className="mt-1 block text-3xl font-semibold text-slate-950">{value}</strong>
        </div>
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md ring-1 ${tones[tone]}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-sm text-slate-600">{hint}</p>
    </section>
  );
}

function RoleBadge({ role }: { role: Role }) {
  const tones: Record<Role, string> = {
    ADMIN: 'bg-amber-50 text-amber-800 ring-amber-200',
    USER: 'bg-sky-50 text-sky-800 ring-sky-200',
    CLIENT: 'bg-slate-100 text-slate-700 ring-slate-200'
  };

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${tones[role]}`}>
      {roleLabels[role]}
    </span>
  );
}

function UserStatusBadge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${active ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}`}>
      {active ? 'Ativo' : 'Inativo'}
    </span>
  );
}
