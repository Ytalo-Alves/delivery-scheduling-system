import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import { ReportsService } from '../services/reports.service.js';

export function registerDashboardRoutes(app: FastifyInstance, context: AppContext) {
  const service = new ReportsService(context.repositories);

  app.get('/dashboard', { preHandler: authGuard(context) }, async (request) => {
    return service.dashboard(currentUser(request));
  });
}
