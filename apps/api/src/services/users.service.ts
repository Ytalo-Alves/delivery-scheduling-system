import type { AuthUser, Role } from '../domain.js';
import { toPublicUser } from '../domain.js';
import { AppError } from '../errors.js';
import type { Repositories } from '../repositories/index.js';
import { hashPassword } from '../security/password.js';

export type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role: Role;
};

export type UpdateUserInput = Partial<{
  name: string;
  email: string;
  password: string;
  role: Role;
  is_active: boolean;
}>;

export class UsersService {
  constructor(private readonly repositories: Repositories) {}

  private ensureAdmin(actor: AuthUser) {
    if (actor.role !== 'ADMIN') {
      throw new AppError(403, 'Apenas administradores podem gerenciar usuarios', 'FORBIDDEN');
    }
  }

  async create(actor: AuthUser, input: CreateUserInput) {
    this.ensureAdmin(actor);
    const existing = await this.repositories.users.findByEmail(input.email);
    if (existing) {
      throw new AppError(409, 'Email ja cadastrado', 'EMAIL_ALREADY_EXISTS');
    }

    const user = await this.repositories.users.create({
      name: input.name,
      email: input.email,
      password_hash: await hashPassword(input.password),
      role: input.role,
      is_active: true
    });

    return toPublicUser(user);
  }

  async list(actor: AuthUser) {
    this.ensureAdmin(actor);
    const users = await this.repositories.users.list();
    return users.map(toPublicUser);
  }

  async findById(actor: AuthUser, id: string) {
    if (actor.role !== 'ADMIN' && actor.id !== id) {
      throw new AppError(403, 'Acesso negado ao usuario solicitado', 'FORBIDDEN');
    }

    const user = await this.repositories.users.findById(id);
    if (!user) throw new AppError(404, 'Usuario nao encontrado', 'USER_NOT_FOUND');
    return toPublicUser(user);
  }

  async update(actor: AuthUser, id: string, input: UpdateUserInput) {
    this.ensureAdmin(actor);

    const current = await this.repositories.users.findById(id);
    if (!current) throw new AppError(404, 'Usuario nao encontrado', 'USER_NOT_FOUND');

    if (input.email && input.email.toLowerCase() !== current.email) {
      const existing = await this.repositories.users.findByEmail(input.email);
      if (existing) throw new AppError(409, 'Email ja cadastrado', 'EMAIL_ALREADY_EXISTS');
    }

    const updated = await this.repositories.users.update(id, {
      name: input.name,
      email: input.email,
      password_hash: input.password ? await hashPassword(input.password) : undefined,
      role: input.role,
      is_active: input.is_active
    });

    if (!updated) throw new AppError(404, 'Usuario nao encontrado', 'USER_NOT_FOUND');
    return toPublicUser(updated);
  }

  async deactivate(actor: AuthUser, id: string) {
    this.ensureAdmin(actor);
    if (actor.id === id) {
      throw new AppError(400, 'Administrador nao pode desativar a propria conta', 'INVALID_OPERATION');
    }

    const user = await this.repositories.users.deactivate(id);
    if (!user) throw new AppError(404, 'Usuario nao encontrado', 'USER_NOT_FOUND');
    return toPublicUser(user);
  }

  async activate(actor: AuthUser, id: string) {
    this.ensureAdmin(actor);

    const user = await this.repositories.users.activate(id);
    if (!user) throw new AppError(404, 'Usuario nao encontrado', 'USER_NOT_FOUND');
    return toPublicUser(user);
  }
}
