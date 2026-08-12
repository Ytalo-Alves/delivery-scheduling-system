import type { FastifyInstance } from 'fastify';
import { authGuard, currentUser, type AppContext } from '../http/context.js';
import { AppError } from '../errors.js';
import { loginSchema } from '../schemas.js';
import { AuthService } from '../services/auth.service.js';

const loginRateLimitWindowMs = 15 * 60 * 1000;
const loginRateLimitMaxFailures = 5;

type LoginFailureCounter = {
  count: number;
  resetAt: number;
};

function createLoginFailureLimiter() {
  const failures = new Map<string, LoginFailureCounter>();

  function counterFor(key: string) {
    const now = Date.now();
    const current = failures.get(key);
    if (!current || current.resetAt <= now) {
      return { count: 0, resetAt: now + loginRateLimitWindowMs };
    }
    return current;
  }

  return {
    assertAllowed(key: string) {
      const current = counterFor(key);
      failures.set(key, current);
      if (current.count >= loginRateLimitMaxFailures) {
        throw new AppError(429, 'Muitas tentativas de login. Tente novamente mais tarde.', 'RATE_LIMITED');
      }
    },
    clear(key: string) {
      failures.delete(key);
    },
    recordFailure(key: string) {
      const current = counterFor(key);
      failures.set(key, {
        count: current.count + 1,
        resetAt: current.resetAt
      });
    }
  };
}

export function registerAuthRoutes(app: FastifyInstance, context: AppContext) {
  const service = new AuthService(context.repositories, context.jwtSecret, context.jwtExpiresIn);
  const loginFailureLimiter = createLoginFailureLimiter();

  app.post('/auth/login', async (request) => {
    const input = loginSchema.parse(request.body);
    const key = `${request.ip}:${input.email.toLowerCase()}`;
    loginFailureLimiter.assertAllowed(key);

    try {
      const response = await service.login(input.email, input.password);
      loginFailureLimiter.clear(key);
      return response;
    } catch (error) {
      if (error instanceof AppError && error.code === 'INVALID_CREDENTIALS') {
        loginFailureLimiter.recordFailure(key);
      }
      throw error;
    }
  });

  app.post('/auth/logout', { preHandler: authGuard(context) }, async () => ({
    success: true
  }));

  app.get('/auth/me', { preHandler: authGuard(context) }, async (request) => {
    const user = currentUser(request);
    return service.me(user.id);
  });
}
