import jwt from 'jsonwebtoken';
import type { AuthUser } from '../domain.js';
import { toPublicUser } from '../domain.js';
import { AppError } from '../errors.js';
import type { Repositories } from '../repositories/index.js';
import { comparePassword } from '../security/password.js';

export class AuthService {
  constructor(
    private readonly repositories: Repositories,
    private readonly jwtSecret: string,
    private readonly jwtExpiresIn: string
  ) {}

  async login(email: string, password: string) {
    const user = await this.repositories.users.findByEmail(email);
    if (!user || !user.is_active) {
      throw new AppError(401, 'Email ou senha invalidos', 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await comparePassword(password, user.password_hash);
    if (!isPasswordValid) {
      throw new AppError(401, 'Email ou senha invalidos', 'INVALID_CREDENTIALS');
    }

    const authUser: AuthUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    const token = jwt.sign(authUser, this.jwtSecret, {
      subject: user.id,
      expiresIn: this.jwtExpiresIn as never
    });

    return {
      token,
      user: toPublicUser(user)
    };
  }

  async me(userId: string) {
    const user = await this.repositories.users.findById(userId);
    if (!user || !user.is_active) {
      throw new AppError(401, 'Usuario nao autenticado', 'UNAUTHENTICATED');
    }
    return toPublicUser(user);
  }
}
