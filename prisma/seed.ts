import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const PERMISSIONS = [
  'catalog:read',
  'catalog:write',
  'orders:read',
  'orders:manage',
  'customers:read',
  'customers:manage',
  'settings:read',
  'settings:manage',
  'content:read',
  'content:manage',
] as const;

const READ_PERMISSIONS = [
  'catalog:read',
  'orders:read',
  'customers:read',
  'settings:read',
  'content:read',
] as const;

const DEFAULT_SETTINGS = [
  { key: 'store.name', value: 'EFluxCom Store', group: 'store', isPublic: true },
  { key: 'store.currency', value: 'USD', group: 'store', isPublic: true },
  { key: 'store.locale', value: 'en-US', group: 'store', isPublic: true },
  { key: 'store.timezone', value: 'UTC', group: 'store', isPublic: true },
  { key: 'tax.inclusive', value: false, group: 'tax', isPublic: false },
] as const;

const SEED_ADMIN_PASSWORD = process.env['SEED_ADMIN_PASSWORD'] ?? 'Admin123!';

async function main(): Promise<void> {
  console.log('Seeding database...');

  // Create permissions
  const permissionRecords = await Promise.all(
    PERMISSIONS.map((key) =>
      prisma.permission.upsert({
        where: { key },
        create: { key },
        update: {},
      }),
    ),
  );
  console.log(`Created ${permissionRecords.length} permissions`);

  // Create roles
  const superadminRole = await prisma.role.upsert({
    where: { name: 'superadmin' },
    create: { name: 'superadmin' },
    update: {},
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    create: { name: 'admin' },
    update: {},
  });
  console.log('Created roles: superadmin, admin');

  // Assign all permissions to superadmin
  for (const perm of permissionRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: superadminRole.id, permissionId: perm.id },
      },
      create: { roleId: superadminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned all permissions to superadmin');

  // Assign read permissions to admin
  const readPermRecords = permissionRecords.filter((p) =>
    (READ_PERMISSIONS as readonly string[]).includes(p.key),
  );
  for (const perm of readPermRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id },
      },
      create: { roleId: adminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned read permissions to admin');

  // Create initial admin user
  const adminPasswordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);
  const adminUser = await prisma.adminUser.upsert({
    where: {
      admin_email_unique: { email: 'admin@efluxcom.local', deletedAt: null as unknown as Date },
    },
    create: {
      email: 'admin@efluxcom.local',
      passwordHash: adminPasswordHash,
      firstName: 'Admin',
      lastName: 'User',
    },
    update: {},
  });

  // Assign superadmin role to admin user
  await prisma.adminUserRole.upsert({
    where: {
      adminUserId_roleId: { adminUserId: adminUser.id, roleId: superadminRole.id },
    },
    create: { adminUserId: adminUser.id, roleId: superadminRole.id },
    update: {},
  });
  console.log(`Created admin user: admin@efluxcom.local (superadmin)`);

  // Create default store settings
  for (const setting of DEFAULT_SETTINGS) {
    await prisma.storeSettings.upsert({
      where: { key: setting.key },
      create: {
        key: setting.key,
        value: setting.value as never,
        group: setting.group,
        isPublic: setting.isPublic,
      },
      update: {},
    });
  }
  console.log(`Created ${DEFAULT_SETTINGS.length} default store settings`);

  console.log('Seeding complete!');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
