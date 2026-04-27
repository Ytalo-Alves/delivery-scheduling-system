import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import { scheduleQuerySchema } from '../schemas.js';
import { ReportsService } from '../services/reports.service.js';

export function registerReportRoutes(app: FastifyInstance, context: AppContext) {
  const service = new ReportsService(context.repositories);

  app.get('/reports/schedules', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const query = scheduleQuerySchema.parse(request.query);
    return service.schedules(currentUser(request), query);
  });

  app.get('/reports/schedules/export', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request, reply) => {
    const query = scheduleQuerySchema.parse(request.query);
    const csv = await service.exportCsv(currentUser(request), query);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="agendamentos.csv"')
      .send(csv);
  });
}
