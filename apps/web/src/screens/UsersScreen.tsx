import { zodResolver } from '@hookform/resolvers/zod';
import { Power, ShieldCheck, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { api, getApiError } from '../api';
import { Button, Field, Input, Panel, Select } from '../components/ui';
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
      onSuccess('Usuario criado.');
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  async function deactivate(user: User) {
    if (!confirm(`Desativar ${user.name}?`)) return;
    try {
      await api.patch(`/users/${user.id}/deactivate`);
      onSuccess('Usuario desativado.');
      await load();
    } catch (error) {
      onError(getApiError(error));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <Panel className="p-5">
        <header className="mb-5 flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-teal-50 text-teal-700">
            <UserPlus size={22} />
          </span>
          <h2 className="text-xl font-bold text-zinc-950">Novo usuario</h2>
        </header>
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
          <Button type="submit" disabled={isSubmitting}>Criar usuario</Button>
        </form>
      </Panel>

      <Panel>
        <header className="flex items-center gap-3 border-b border-zinc-200 px-5 py-4">
          <ShieldCheck size={22} className="text-teal-700" />
          <h2 className="text-xl font-bold text-zinc-950">Usuarios</h2>
        </header>
        {loading ? (
          <p className="p-5 text-sm font-semibold text-zinc-500">Carregando usuarios...</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-5 py-3">Nome</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Perfil</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="px-5 py-4 font-bold text-zinc-950">{user.name}</td>
                    <td className="px-5 py-4 text-zinc-600">{user.email}</td>
                    <td className="px-5 py-4 font-semibold text-zinc-700">{user.role}</td>
                    <td className="px-5 py-4">{user.is_active ? 'Ativo' : 'Inativo'}</td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={!user.is_active}
                        icon={<Power size={16} />}
                        onClick={() => deactivate(user)}
                      >
                        Desativar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
