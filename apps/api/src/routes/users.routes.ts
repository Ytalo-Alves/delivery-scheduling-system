import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import { createUserSchema, idParamSchema, updateUserSchema } from '../schemas.js';
import { UsersService } from '../services/users.service.js';

export function registerUserRoutes(app: FastifyInstance, context: AppContext) {
  const service = new UsersService(context.repositories);

  app.post('/users', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const input = createUserSchema.parse(request.body);
    return service.create(currentUser(request), input);
  });

  app.get('/users', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    return service.list(currentUser(request));
  });

  app.get('/users/:id', { preHandler: authGuard(context) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    return service.findById(currentUser(request), params.id);
  });

  app.put('/users/:id', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = updateUserSchema.parse(request.body);
    return service.update(currentUser(request), params.id, input);
  });

  app.patch('/users/:id/deactivate', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    return service.deactivate(currentUser(request), params.id);
  });

  app.patch('/users/:id/activate', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    return service.activate(currentUser(request), params.id);
  });
}
