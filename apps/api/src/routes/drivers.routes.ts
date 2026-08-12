import type { FastifyInstance } from 'fastify';
import { toPublicDriver } from '../domain.js';
import { driverQuerySchema } from '../schemas.js';
import { authGuard, type AppContext } from '../http/context.js';

export function registerDriverRoutes(app: FastifyInstance, context: AppContext) {
  app.get('/drivers', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const query = driverQuerySchema.parse(request.query);
    const driver = await context.repositories.drivers.findByDocument(query.document);
    return driver ? toPublicDriver(driver) : null;
  });
}
