import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly code = 'APP_ERROR',
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        message: error.message,
        code: error.code,
        details: error.details
      });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        message: 'Dados invalidos',
        code: 'VALIDATION_ERROR',
        details: error.flatten()
      });
    }

    app.log.error(error);

    return reply.status(500).send({
      message: 'Erro interno do servidor',
      code: 'INTERNAL_SERVER_ERROR'
    });
  });
}
