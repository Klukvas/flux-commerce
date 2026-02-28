import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_WAREHOUSE,
  WAREHOUSES,
  UPDATE_WAREHOUSE,
  ADJUST_STOCK,
  STOCK_LEVEL,
  RESERVE_STOCK,
  RELEASE_RESERVATION,
  INVENTORY_MOVEMENTS,
} from '../helpers/graphql/inventory.queries.js';
import { CREATE_CATEGORY, CREATE_PRODUCT, CREATE_VARIANT, PUBLISH_PRODUCT } from '../helpers/graphql/catalog.queries.js';

describe('Inventory Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let variantId: string;
  let warehouseId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = await getTestPrisma();
    await truncateAllTables();
    await seedBaseData(prisma);

    await prisma.currency.create({
      data: { code: 'USD', name: 'US Dollar', symbol: '$', decimalPlaces: 2 },
    });

    const admin = await loginAdmin(app);
    adminToken = admin.accessToken;

    // Create a product + variant for stock operations
    const { body: catBody } = await gql(app).send(
      CREATE_CATEGORY,
      { input: { name: 'Inventory Test' } },
      { token: adminToken },
    );
    const categoryId = expectSuccess<{ category: { id: string } }>(catBody, 'createCategory').category.id;

    const { body: prodBody } = await gql(app).send(
      CREATE_PRODUCT,
      { input: { name: 'Stock Item', categoryIds: [categoryId] } },
      { token: adminToken },
    );
    const productId = expectSuccess<{ product: { id: string } }>(prodBody, 'createProduct').product.id;

    const { body: varBody } = await gql(app).send(
      CREATE_VARIANT,
      {
        productId,
        input: {
          sku: 'STOCK-001',
          name: 'Stock Item Standard',
          prices: [{ currencyCode: 'USD', amount: 1000 }],
        },
      },
      { token: adminToken },
    );
    variantId = expectSuccess<{ variant: { id: string } }>(varBody, 'createProductVariant').variant.id;

    await gql(app).send(PUBLISH_PRODUCT, { id: productId }, { token: adminToken });
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  it('should create a warehouse', async () => {
    const { body } = await gql(app).send(
      CREATE_WAREHOUSE,
      {
        input: {
          name: 'East Coast WH',
          code: 'EAST',
          address1: '500 Warehouse Rd',
          city: 'Charlotte',
          state: 'NC',
          postalCode: '28202',
          countryCode: 'US',
          priority: 1,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      warehouse: { id: string; name: string; code: string; countryCode: string };
    }>(body, 'createWarehouse');

    expect(result.warehouse.name).toBe('East Coast WH');
    expect(result.warehouse.code).toBe('EAST');
    warehouseId = result.warehouse.id;
  });

  it('should query warehouses', async () => {
    const { body } = await gql(app).send(WAREHOUSES, {}, { token: adminToken });

    const warehouses = extractData<{ id: string; name: string }[]>(body, 'warehouses');
    expect(warehouses.length).toBeGreaterThanOrEqual(1);
    expect(warehouses.some((w) => w.name === 'East Coast WH')).toBe(true);
  });

  it('should update a warehouse', async () => {
    const { body } = await gql(app).send(
      UPDATE_WAREHOUSE,
      { id: warehouseId, input: { name: 'East Coast WH Updated', priority: 2 } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      warehouse: { id: string; name: string; priority: number };
    }>(body, 'updateWarehouse');

    expect(result.warehouse.name).toBe('East Coast WH Updated');
    expect(result.warehouse.priority).toBe(2);
  });

  it('should adjust stock (RECEIPT, qty 50)', async () => {
    const { body } = await gql(app).send(
      ADJUST_STOCK,
      {
        input: {
          variantId,
          warehouseId,
          quantity: 50,
          type: 'RECEIPT',
          note: 'Initial receipt',
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      stockLevel: { onHand: number; reserved: number; available: number };
    }>(body, 'adjustStock');

    expect(result.stockLevel.onHand).toBe(50);
    expect(result.stockLevel.available).toBe(50);
  });

  it('should query stock level (onHand = 50)', async () => {
    const { body } = await gql(app).send(
      STOCK_LEVEL,
      { variantId, warehouseId },
      { token: adminToken },
    );

    const stockLevel = extractData<{
      onHand: number;
      reserved: number;
      available: number;
    }>(body, 'stockLevel');

    expect(stockLevel.onHand).toBe(50);
    expect(stockLevel.reserved).toBe(0);
    expect(stockLevel.available).toBe(50);
  });

  let reservationId: string;

  it('should reserve stock (qty 10)', async () => {
    const expiresAt = new Date(Date.now() + 3600000).toISOString(); // 1 hour from now

    const { body } = await gql(app).send(
      RESERVE_STOCK,
      {
        input: {
          variantId,
          warehouseId,
          quantity: 10,
          expiresAt,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      reservation: { id: string; quantity: number; status: string };
    }>(body, 'reserveStock');

    expect(result.reservation.quantity).toBe(10);
    expect(result.reservation.status).toBe('PENDING');
    reservationId = result.reservation.id;

    // Verify stock level updated
    const { body: slBody } = await gql(app).send(
      STOCK_LEVEL,
      { variantId, warehouseId },
      { token: adminToken },
    );
    const sl = extractData<{ reserved: number; available: number }>(slBody, 'stockLevel');
    expect(sl.reserved).toBe(10);
    expect(sl.available).toBe(40);
  });

  it('should release reservation', async () => {
    const { body } = await gql(app).send(
      RELEASE_RESERVATION,
      { id: reservationId },
      { token: adminToken },
    );

    const result = expectSuccess<{
      reservation: { id: string; status: string };
    }>(body, 'releaseReservation');

    expect(result.reservation.status).toBe('RELEASED');

    // Verify stock level restored
    const { body: slBody } = await gql(app).send(
      STOCK_LEVEL,
      { variantId, warehouseId },
      { token: adminToken },
    );
    const sl = extractData<{ reserved: number; available: number }>(slBody, 'stockLevel');
    expect(sl.reserved).toBe(0);
    expect(sl.available).toBe(50);
  });

  it('should query inventory movements', async () => {
    // First get the stockLevelId
    const { body: slBody } = await gql(app).send(
      STOCK_LEVEL,
      { variantId, warehouseId },
      { token: adminToken },
    );
    const stockLevelId = extractData<{ id: string }>(slBody, 'stockLevel').id;

    const { body } = await gql(app).send(
      INVENTORY_MOVEMENTS,
      { stockLevelId, limit: 10 },
      { token: adminToken },
    );

    const movements = extractData<{ id: string; type: string; quantity: number }[]>(body, 'inventoryMovements');
    expect(movements.length).toBeGreaterThanOrEqual(1);
    expect(movements.some((m) => m.type === 'RECEIPT' && m.quantity === 50)).toBe(true);
  });
});
