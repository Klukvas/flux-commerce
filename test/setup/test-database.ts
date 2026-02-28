import { PrismaClient } from '@prisma/client';

let prisma: PrismaClient | undefined;

export async function getTestPrisma(): Promise<PrismaClient> {
  if (!prisma) {
    prisma = new PrismaClient({
      datasourceUrl: process.env['DATABASE_URL'],
    });
    await prisma.$connect();
  }
  return prisma;
}

export async function truncateAllTables(): Promise<void> {
  const client = await getTestPrisma();
  const tables = await client.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename != '_prisma_migrations'
  `;

  if (tables.length > 0) {
    const tableNames = tables.map((t) => `"${t.tablename}"`).join(', ');
    await client.$executeRawUnsafe(`TRUNCATE TABLE ${tableNames} CASCADE`);
  }
}

export async function cleanupTestDatabase(): Promise<void> {
  if (prisma) {
    await prisma.$disconnect();
    prisma = undefined;
  }
}
