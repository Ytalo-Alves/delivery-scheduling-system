import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import {
  approveSchema,
  cancelScheduleSchema,
  createScheduleSchema,
  idParamSchema,
  rejectScheduleSchema,
  rescheduleSchema,
  scheduleQuerySchema,
  updateScheduleSchema
} from '../schemas.js';
import { NotificationsService } from '../services/notifications.service.js';
import { SchedulesService } from '../services/schedules.service.js';

export function registerScheduleRoutes(app: FastifyInstance, context: AppContext) {
  const notifications = new NotificationsService(context.repositories, context.mailer);
  const service = new SchedulesService(context.repositories, notifications);

  app.post('/schedules', { preHandler: authGuard(context, ['CLIENT']) }, async (request) => {
    const input = createScheduleSchema.parse(request.body);
    return service.create(currentUser(request), input);
  });

  app.get('/schedules', { preHandler: authGuard(context) }, async (request) => {
    const query = scheduleQuerySchema.parse(request.query);
    return service.list(currentUser(request), query);
  });

  app.get('/schedules/:id', { preHandler: authGuard(context) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    return service.findById(currentUser(request), params.id);
  });

  app.patch('/schedules/:id/approve', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = approveSchema.parse(request.body ?? {});
    return service.approve(currentUser(request), params.id, input.notes);
  });

  app.patch('/schedules/:id/reject', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = rejectScheduleSchema.parse(request.body);
    return service.reject(currentUser(request), params.id, input.reason);
  });

  app.patch('/schedules/:id/cancel', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = cancelScheduleSchema.parse(request.body);
    return service.cancel(currentUser(request), params.id, input.reason);
  });

  app.patch('/schedules/:id/reschedule', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = rescheduleSchema.parse(request.body);
    return service.reschedule(currentUser(request), params.id, input);
  });

  app.patch('/schedules/:id', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = updateScheduleSchema.parse(request.body);
    return service.update(currentUser(request), params.id, input);
  });
}
