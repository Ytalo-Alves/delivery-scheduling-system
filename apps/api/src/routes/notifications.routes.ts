import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import {
  idParamSchema,
  manualNotificationSchema,
  notificationQuerySchema
} from '../schemas.js';
import { NotificationsService } from '../services/notifications.service.js';

export function registerNotificationRoutes(app: FastifyInstance, context: AppContext) {
  const service = new NotificationsService(context.repositories, context.mailer);

  app.post('/notifications/schedules/:id/send', { preHandler: authGuard(context, ['ADMIN', 'USER']) }, async (request) => {
    const params = idParamSchema.parse(request.params);
    const input = manualNotificationSchema.parse(request.body ?? {});
    return service.sendManual(currentUser(request), params.id, input);
  });

  app.get('/notifications', { preHandler: authGuard(context) }, async (request) => {
    const query = notificationQuerySchema.parse(request.query);
    return service.list(currentUser(request), query);
  });
}
