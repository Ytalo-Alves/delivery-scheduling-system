import type { FastifyInstance } from 'fastify';
import { driverQuerySchema } from '../schemas.js';
import { authGuard, type AppContext } from '../http/context.js';

export function registerDriverRoutes(app: FastifyInstance, context: AppContext) {
  app.get('/drivers', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const query = driverQuerySchema.parse(request.query);
    return context.repositories.drivers.findByDocument(query.document);
  });
}
