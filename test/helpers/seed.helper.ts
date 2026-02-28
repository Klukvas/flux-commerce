import type { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

interface SeedResult {
  readonly adminUserId: string;
  readonly adminRoleId: string;
  readonly superadminRoleId: string;
}

export async function seedBaseData(prisma: PrismaClient): Promise<SeedResult> {
  const rounds = parseInt(process.env['BCRYPT_ROUNDS'] ?? '4', 10);
  const passwordHash = await bcrypt.hash('AdminPassword1', rounds);

  const adminRole = await prisma.role.create({
    data: { name: 'admin' },
  });

  const superadminRole = await prisma.role.create({
    data: { name: 'superadmin' },
  });

  const adminUser = await prisma.adminUser.create({
    data: {
      email: 'admin@efluxcom.local',
      passwordHash,
      firstName: 'Admin',
      lastName: 'User',
    },
  });

  await prisma.adminUserRole.create({
    data: {
      adminUserId: adminUser.id,
      roleId: adminRole.id,
    },
  });

  return {
    adminUserId: adminUser.id,
    adminRoleId: adminRole.id,
    superadminRoleId: superadminRole.id,
  };
}
