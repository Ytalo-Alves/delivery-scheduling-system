import { describe, expect, it } from 'vitest';
import type { AuthUser, User } from '../domain.js';
import { MemoryRepositories } from '../repositories/memory.js';
import { hashPassword } from '../security/password.js';
import { UsersService } from './users.service.js';

const admin: AuthUser = {
  id: 'admin-id',
  name: 'Admin',
  email: 'admin@test.com',
  role: 'ADMIN'
};

const operator: AuthUser = {
  id: 'operator-id',
  name: 'Operador',
  email: 'operator@test.com',
  role: 'USER'
};

async function user(overrides: Partial<User> = {}): Promise<User> {
  const timestamp = new Date().toISOString();
  return {
    id: 'client-id',
    name: 'Cliente',
    email: 'client@test.com',
    password_hash: await hashPassword('Password@123'),
    role: 'CLIENT',
    is_active: true,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides
  };
}

describe('UsersService', () => {
  // Testa o caso de uso de criacao administrativa de usuario com senha criptografada.
  it('cria usuario quando ator e admin e email nao existe', async () => {
    const service = new UsersService(new MemoryRepositories());

    const created = await service.create(admin, {
      name: 'Novo Cliente',
      email: 'novo@test.com',
      password: 'Password@123',
      role: 'CLIENT'
    });

    expect(created.email).toBe('novo@test.com');
    expect('password_hash' in created).toBe(false);
  });

  // Testa o caso de uso de bloqueio de criacao por permissao ou email duplicado.
  it('bloqueia criacao sem permissao ou com email duplicado', async () => {
    const repositories = new MemoryRepositories({ users: [await user()] });
    const service = new UsersService(repositories);

    await expect(service.create(operator, {
      name: 'Sem Permissao',
      email: 'sem-permissao@test.com',
      password: 'Password@123',
      role: 'CLIENT'
    })).rejects.toMatchObject({ code: 'FORBIDDEN' });

    await expect(service.create(admin, {
      name: 'Duplicado',
      email: 'client@test.com',
      password: 'Password@123',
      role: 'CLIENT'
    })).rejects.toMatchObject({ code: 'EMAIL_ALREADY_EXISTS' });
  });

  // Testa o caso de uso de listagem administrativa com dados publicos.
  it('lista usuarios somente para admin', async () => {
    const service = new UsersService(new MemoryRepositories({ users: [await user()] }));

    const result = await service.list(admin);

    expect(result).toHaveLength(1);
    expect('password_hash' in result[0]).toBe(false);
    await expect(service.list(operator)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  // Testa o caso de uso de busca por id respeitando admin ou proprio usuario.
  it('busca usuario por id com regra de permissao', async () => {
    const service = new UsersService(new MemoryRepositories({ users: [await user()] }));

    const own = await service.findById({ ...operator, id: 'client-id' }, 'client-id');

    expect(own.id).toBe('client-id');
    await expect(service.findById(operator, 'client-id')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.findById(admin, 'missing-id')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
  });

  // Testa o caso de uso de atualizacao administrativa com validacao de email duplicado.
  it('atualiza usuario e bloqueia email duplicado', async () => {
    const repositories = new MemoryRepositories({
      users: [
        await user(),
        await user({ id: 'other-id', email: 'other@test.com' })
      ]
    });
    const service = new UsersService(repositories);

    const updated = await service.update(admin, 'client-id', { name: 'Cliente Atualizado' });

    expect(updated.name).toBe('Cliente Atualizado');
    await expect(service.update(admin, 'client-id', { email: 'other@test.com' })).rejects.toMatchObject({
      code: 'EMAIL_ALREADY_EXISTS'
    });
    await expect(service.update(operator, 'client-id', { name: 'Bloqueado' })).rejects.toMatchObject({
      code: 'FORBIDDEN'
    });
  });

  // Testa o caso de uso de desativacao impedindo auto-desativacao do admin.
  it('desativa usuario quando admin nao e o proprio usuario', async () => {
    const service = new UsersService(new MemoryRepositories({ users: [await user(), await user({ id: 'admin-id', role: 'ADMIN' })] }));

    const inactive = await service.deactivate(admin, 'client-id');

    expect(inactive.is_active).toBe(false);
    await expect(service.deactivate(admin, 'admin-id')).rejects.toMatchObject({ code: 'INVALID_OPERATION' });
  });

  // Testa o caso de uso de ativacao administrativa de usuario.
  it('ativa usuario existente por admin', async () => {
    const service = new UsersService(new MemoryRepositories({ users: [await user({ is_active: false })] }));

    const active = await service.activate(admin, 'client-id');

    expect(active.is_active).toBe(true);
    await expect(service.activate(operator, 'client-id')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
