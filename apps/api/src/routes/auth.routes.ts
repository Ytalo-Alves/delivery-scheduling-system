import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import { loginSchema } from '../schemas.js';
import { AuthService } from '../services/auth.service.js';

export function registerAuthRoutes(app: FastifyInstance, context: AppContext) {
  const service = new AuthService(context.repositories, context.jwtSecret, context.jwtExpiresIn);

  app.post('/auth/login', async (request) => {
    const input = loginSchema.parse(request.body);
    return service.login(input.email, input.password);
  });

  app.post('/auth/logout', { preHandler: authGuard(context) }, async () => ({
    success: true
  }));

  app.get('/auth/me', { preHandler: authGuard(context) }, async (request) => {
    const user = currentUser(request);
    return service.me(user.id);
  });
}
