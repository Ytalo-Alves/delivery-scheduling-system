import { describe, expect, it } from 'vitest';
import type { User } from '../domain.js';
import { MemoryRepositories } from '../repositories/memory.js';
import { hashPassword } from '../security/password.js';
import { AuthService } from './auth.service.js';

const jwtSecret = 'unit-test-secret-with-at-least-32-characters';

async function user(overrides: Partial<User> = {}): Promise<User> {
  const timestamp = new Date().toISOString();
  return {
    id: 'user-id',
    name: 'Usuario Teste',
    email: 'usuario@test.com',
    password_hash: await hashPassword('Password@123'),
    role: 'ADMIN',
    is_active: true,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides
  };
}

describe('AuthService', () => {
  // Testa o caso de uso de login valido com geracao de token e retorno sanitizado do usuario.
  it('autentica usuario ativo com senha correta', async () => {
    const repositories = new MemoryRepositories({ users: [await user()] });
    const service = new AuthService(repositories, jwtSecret, '1h');

    const result = await service.login('usuario@test.com', 'Password@123');

    expect(result.token).toEqual(expect.any(String));
    expect(result.user.email).toBe('usuario@test.com');
    expect('password_hash' in result.user).toBe(false);
  });

  // Testa o caso de uso de rejeicao quando email, senha ou status ativo nao permitem login.
  it('bloqueia login invalido ou usuario inativo', async () => {
    const repositories = new MemoryRepositories({
      users: [await user({ is_active: false })]
    });
    const service = new AuthService(repositories, jwtSecret, '1h');

    await expect(service.login('usuario@test.com', 'Password@123')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      statusCode: 401
    });
    await expect(service.login('usuario@test.com', 'senha-errada')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      statusCode: 401
    });
  });

  // Testa o caso de uso de consulta do usuario autenticado pelo id.
  it('retorna dados do usuario autenticado no me', async () => {
    const repositories = new MemoryRepositories({ users: [await user()] });
    const service = new AuthService(repositories, jwtSecret, '1h');

    const result = await service.me('user-id');

    expect(result.id).toBe('user-id');
    expect('password_hash' in result).toBe(false);
  });

  // Testa o caso de uso de bloqueio do me quando usuario nao existe ou esta inativo.
  it('bloqueia me para usuario inexistente ou inativo', async () => {
    const repositories = new MemoryRepositories({
      users: [await user({ is_active: false })]
    });
    const service = new AuthService(repositories, jwtSecret, '1h');

    await expect(service.me('missing-id')).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      statusCode: 401
    });
    await expect(service.me('user-id')).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
      statusCode: 401
    });
  });
});
