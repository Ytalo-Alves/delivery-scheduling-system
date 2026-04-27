import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@agendamento.com';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.user.upsert({
    where: { email },
    update: {
      name: 'Administrador',
      password_hash: passwordHash,
      role: 'ADMIN',
      is_active: true
    },
    create: {
      name: 'Administrador',
      email,
      password_hash: passwordHash,
      role: 'ADMIN',
      is_active: true
    }
  });

  console.log(`Admin seed criado/atualizado: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
