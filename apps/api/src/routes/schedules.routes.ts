import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import {
  approveSchema,
  cancelScheduleSchema,
  checkInSchema,
  completeScheduleSchema,
  createScheduleSchema,
  idParamSchema,
  noShowScheduleSchema,
  rejectScheduleSchema,
  rescheduleSchema,
  startReceivingSchema,
  scheduleQuerySchema,
  updateScheduleSchema
} from '../schemas.js';
import { NotificationsService } from '../services/notifications.service.js';
import { SchedulesService } from '../services/schedules.service.js';

export function registerScheduleRoutes(app: FastifyInstance, context: AppContext) {
  const notifications = new NotificationsService(context.repositories, context.mailer);
  const service = new SchedulesService(context.repositories, notifications);

  app.post('/schedules', { preHandler: authGuard(context, ['ADMIN', 'CLIENT']) }, async (request) => {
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

  app.patch('/schedules/:id/approve', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = approveSchema.parse(request.body ?? {});
    return service.approve(currentUser(request), params.id, input.notes);
  });

  app.patch('/schedules/:id/reject', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = rejectScheduleSchema.parse(request.body);
    return service.reject(currentUser(request), params.id, input.reason);
  });

  app.patch('/schedules/:id/check-in', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = checkInSchema.parse(request.body);
    return service.checkIn(currentUser(request), params.id, input);
  });

  app.patch('/schedules/:id/start-receiving', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = startReceivingSchema.parse(request.body);
    return service.startReceiving(currentUser(request), params.id, input);
  });

  app.patch('/schedules/:id/complete', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = completeScheduleSchema.parse(request.body ?? {});
    return service.complete(currentUser(request), params.id, input.notes);
  });

  app.patch('/schedules/:id/no-show', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = noShowScheduleSchema.parse(request.body ?? {});
    return service.noShow(currentUser(request), params.id, input.notes);
  });

  app.patch('/schedules/:id/cancel', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = cancelScheduleSchema.parse(request.body);
    return service.cancel(currentUser(request), params.id, input.reason);
  });

  app.patch('/schedules/:id/reschedule', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = rescheduleSchema.parse(request.body);
    return service.reschedule(currentUser(request), params.id, input);
  });

  app.patch('/schedules/:id', { preHandler: authGuard(context, ['ADMIN']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = updateScheduleSchema.parse(request.body);
    return service.update(currentUser(request), params.id, input);
  });
}
