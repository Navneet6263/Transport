/**
 * Creates the settings row, default load types and the first admin.
 * Safe to run more than once – it never overwrites existing data.
 */
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const LOAD_TYPES = ['Trailer', 'Taurus', '20 Feet', '22 Feet', 'Canter'];

async function main() {
  await prisma.setting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  for (const [i, name] of LOAD_TYPES.entries()) {
    await prisma.loadType.upsert({ where: { name }, update: {}, create: { name, sortOrder: i } });
  }

  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@srl.local').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe@123';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: {
        name: process.env.SEED_ADMIN_NAME ?? 'Admin',
        email,
        role: Role.ADMIN,
        passwordHash: await bcrypt.hash(password, 12),
      },
    });
    console.log(`Admin created: ${email}  (change the password after first login)`);
  } else {
    console.log(`Admin ${email} already exists – skipped`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
