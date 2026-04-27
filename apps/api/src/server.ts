import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { PrismaRepositories } from './repositories/prisma.js';
import { NodemailerMailer } from './services/mailer.js';
import { buildApp } from './app.js';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('1h'),
  NODE_ENV: z.string().default('development'),
  MAIL_HOST: z.string().optional(),
  MAIL_PORT: z.coerce.number().optional(),
  MAIL_USER: z.string().optional(),
  MAIL_PASS: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  APP_URL: z.string().optional(),
  FRONTEND_URL: z.string().optional(),
  PORT: z.coerce.number().default(3333)
});

async function start() {
  const env = envSchema.parse(process.env);
  const prisma = new PrismaClient();
  const repositories = new PrismaRepositories(prisma);
  const app = await buildApp({
    repositories,
    jwtSecret: env.JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN,
    mailer: new NodemailerMailer({
      host: env.MAIL_HOST,
      port: env.MAIL_PORT,
      user: env.MAIL_USER,
      pass: env.MAIL_PASS,
      from: env.MAIL_FROM
    })
  });

  app.addHook('onClose', async () => {
    await prisma.$disconnect();
  });

  await app.listen({
    host: '0.0.0.0',
    port: env.PORT
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
