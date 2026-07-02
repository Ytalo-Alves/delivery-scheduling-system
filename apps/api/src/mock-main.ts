import { MemoryRepositories } from './repositories/memory.js';
import { NoopMailer } from './services/mailer.js';
import { hashPassword } from './services/password.js';
import { buildApp } from './app.js';
import type { User } from './domain.js';

async function main() {
  const timestamp = new Date().toISOString();
  const passwordHash = await hashPassword('Admin@12345');
  const users: User[] = [
    {
      id: 'admin-demo',
      name: 'Admin Demo',
      email: 'admin@agendamento.com',
      password_hash: passwordHash,
      role: 'ADMIN',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    },
    {
      id: 'operador-demo',
      name: 'Operador Demo',
      email: 'operador@agendamento.com',
      password_hash: passwordHash,
      role: 'USER',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    },
    {
      id: 'cliente-demo',
      name: 'Cliente Demo',
      email: 'cliente@agendamento.com',
      password_hash: passwordHash,
      role: 'CLIENT',
      is_active: true,
      created_at: timestamp,
      updated_at: timestamp
    }
  ];

  const app = await buildApp({
    repositories: new MemoryRepositories({ users, schedules: [] }),
    jwtSecret: 'mock-secret-with-at-least-32-characters',
    jwtExpiresIn: '1h',
    mailer: new NoopMailer()
  });

  await app.listen({ host: '127.0.0.1', port: 3333 });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
