import type { FastifyReply, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import type { AuthUser, Role } from '../domain.js';
import { AppError } from '../errors.js';
import type { Repositories } from '../repositories/index.js';
import type { Mailer } from '../services/mailer.js';

export type AppContext = {
  repositories: Repositories;
  jwtSecret: string;
  jwtExpiresIn: string;
  mailer: Mailer;
};

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

export function currentUser(request: FastifyRequest): AuthUser {
  if (!request.authUser) {
    throw new AppError(401, 'Usuario nao autenticado', 'UNAUTHENTICATED');
  }
  return request.authUser;
}

export function authGuard(context: AppContext, roles?: Role[]) {
  return async (request: FastifyRequest, _reply: FastifyReply) => {
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      throw new AppError(401, 'Token de autenticacao ausente', 'UNAUTHENTICATED');
    }

    let decoded: jwt.JwtPayload;
    try {
      decoded = jwt.verify(token, context.jwtSecret) as jwt.JwtPayload;
    } catch {
      throw new AppError(401, 'Token invalido ou expirado', 'INVALID_TOKEN');
    }

    const userId = decoded.sub;
    if (!userId || typeof userId !== 'string') {
      throw new AppError(401, 'Token invalido', 'INVALID_TOKEN');
    }

    const user = await context.repositories.users.findById(userId);
    if (!user || !user.is_active) {
      throw new AppError(401, 'Usuario inativo ou inexistente', 'UNAUTHENTICATED');
    }

    request.authUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    if (roles && !roles.includes(user.role)) {
      throw new AppError(403, 'Perfil sem permissao para acessar este recurso', 'FORBIDDEN');
    }
  };
}
