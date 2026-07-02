import cors from '@fastify/cors';
import Fastify from 'fastify';
import { registerErrorHandler } from './errors.js';
import type { AppContext } from './http/context.js';
import { registerAuthRoutes } from './routes/auth.routes.js';
import { registerDashboardRoutes } from './routes/dashboard.routes.js';
import { registerDriverRoutes } from './routes/drivers.routes.js';
import { registerNotificationRoutes } from './routes/notifications.routes.js';
import { registerReportRoutes } from './routes/reports.routes.js';
import { registerScheduleRoutes } from './routes/schedules.routes.js';
import { registerUserRoutes } from './routes/users.routes.js';

function productionOrigins() {
  return [process.env.FRONTEND_URL, process.env.APP_URL]
    .flatMap((value) => value?.split(',') ?? [])
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export async function buildApp(context: AppContext) {
  const app = Fastify({
    logger: process.env.NODE_ENV !== 'test'
  });

  await app.register(cors, {
    credentials: true,
    origin(origin, callback) {
      if (!origin || process.env.NODE_ENV !== 'production') {
        callback(null, true);
        return;
      }

      callback(null, productionOrigins().includes(origin));
    }
  });

  registerErrorHandler(app);

  app.get('/health', async () => ({
    status: 'ok',
    service: 'sistema-agendamento-entregas-api'
  }));

  registerAuthRoutes(app, context);
  registerUserRoutes(app, context);
  registerScheduleRoutes(app, context);
  registerReportRoutes(app, context);
  registerNotificationRoutes(app, context);
  registerDriverRoutes(app, context);
  registerDashboardRoutes(app, context);

  return app;
}
