import { zodResolver } from '@hookform/resolvers/zod';
import { Power, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, EmptyState, Field, Input, LoadingState, Modal, Panel, Select } from '../components/ui';
import type { User } from '../types';

const userSchema = z.object({
  name: z.string().min(2, 'Informe o nome'),
  email: z.string().email('Email invalido'),
  password: z.string().min(8, 'Minimo de 8 caracteres'),
  role: z.enum(['ADMIN', 'USER', 'CLIENT'])
});

type UserForm = z.infer<typeof userSchema>;

export function UsersScreen({
  onSuccess,
  onError
}: {
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [deactivating, setDeactivating] = useState<User | null>(null);
  const [creating, setCreating] = useState(false);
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
      setDeactivating(null);
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  return (
    <div className="grid gap-6">
      <Panel className="overflow-hidden">
        <header className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600 ring-1 ring-slate-200">
              <Users size={21} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-950">Usuários</h2>
              <p className="text-sm text-slate-500">Cadastro, status e perfil de acesso.</p>
            </div>
          </div>
          <Button type="button" icon={<UserPlus size={16} />} onClick={() => setCreating(true)}>
            Novo usuário
          </Button>
        </header>
        {loading ? (
          <LoadingState label="Carregando usuarios..." />
        ) : (
          <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nome</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Perfil</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr key={user.id} className="transition hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium text-slate-950">{user.name}</td>
                    <td className="px-5 py-4 text-slate-600">{user.email}</td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-200">{user.role}</span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${user.is_active ? 'bg-green-50 text-green-700 ring-green-200' : 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                        {user.is_active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!user.is_active}
                        icon={<Power size={16} />}
                        onClick={() => setDeactivating(user)}
                      >
                        Desativar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 p-4 md:hidden">
            {users.map((user) => (
              <article key={user.id} className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-950">{user.name}</p>
                    <p className="mt-1 break-words text-sm text-slate-500">{user.email}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${user.is_active ? 'bg-green-50 text-green-700 ring-green-200' : 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
                    {user.is_active ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium text-slate-700">Perfil: {user.role}</p>
                <Button type="button" variant="secondary" className="mt-4 w-full" disabled={!user.is_active} icon={<Power size={16} />} onClick={() => setDeactivating(user)}>
                  Desativar
                </Button>
              </article>
            ))}
          </div>
          {users.length === 0 ? <EmptyState title="Nenhum usuario encontrado" description="Novos usuarios criados aparecerao nesta lista." icon={<ShieldCheck size={22} />} /> : null}
          </>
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
      {deactivating ? (
        <Modal title="Desativar usuario" onClose={() => setDeactivating(null)}>
          <p className="text-sm text-slate-600">
            Confirmar desativacao de <strong className="font-semibold text-slate-950">{deactivating.name}</strong>?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDeactivating(null)}>Voltar</Button>
            <Button type="button" variant="danger" icon={<Power size={16} />} onClick={() => deactivate(deactivating)}>Desativar</Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
