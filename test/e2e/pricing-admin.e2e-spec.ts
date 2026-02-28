import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_TAX_CATEGORY,
  TAX_CATEGORIES,
  CREATE_TAX_ZONE,
  TAX_ZONES,
  CREATE_TAX_RATE,
  TAX_RATES,
  CREATE_DISCOUNT,
  UPDATE_DISCOUNT,
  CREATE_COUPON,
  DEACTIVATE_COUPON,
} from '../helpers/graphql/pricing.queries.js';

describe('Pricing Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;

  let taxCategoryId: string;
  let taxZoneId: string;
  let discountId: string;
  let couponId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = await getTestPrisma();
    await truncateAllTables();
    await seedBaseData(prisma);

    const admin = await loginAdmin(app);
    adminToken = admin.accessToken;
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  // ── Tax Categories ─────────────────────────────────────

  it('should create a tax category', async () => {
    const { body } = await gql(app).send(
      CREATE_TAX_CATEGORY,
      { input: { name: 'Standard Tax', description: 'Default tax category', isDefault: true } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      taxCategory: { id: string; name: string; isDefault: boolean };
    }>(body, 'createTaxCategory');

    expect(result.taxCategory.name).toBe('Standard Tax');
    expect(result.taxCategory.isDefault).toBe(true);
    taxCategoryId = result.taxCategory.id;
  });

  it('should query tax categories (public)', async () => {
    const { body } = await gql(app).send(TAX_CATEGORIES);

    const categories = extractData<{ id: string; name: string }[]>(body, 'taxCategories');
    expect(categories.length).toBeGreaterThanOrEqual(1);
    expect(categories.some((c) => c.name === 'Standard Tax')).toBe(true);
  });

  // ── Tax Zones ──────────────────────────────────────────

  it('should create a tax zone', async () => {
    const { body } = await gql(app).send(
      CREATE_TAX_ZONE,
      { input: { name: 'US Federal', countryCodes: ['US'] } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      taxZone: { id: string; name: string; countryCodes: string[] };
    }>(body, 'createTaxZone');

    expect(result.taxZone.name).toBe('US Federal');
    taxZoneId = result.taxZone.id;
  });

  it('should query tax zones (public)', async () => {
    const { body } = await gql(app).send(TAX_ZONES);

    const zones = extractData<{ id: string; name: string }[]>(body, 'taxZones');
    expect(zones.length).toBeGreaterThanOrEqual(1);
  });

  // ── Tax Rates ──────────────────────────────────────────

  it('should create a tax rate', async () => {
    const { body } = await gql(app).send(
      CREATE_TAX_RATE,
      {
        input: {
          taxCategoryId,
          taxZoneId,
          name: 'US Sales Tax',
          rate: 0.0825,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      taxRate: { id: string; name: string; rate: number };
    }>(body, 'createTaxRate');

    expect(result.taxRate.name).toBe('US Sales Tax');
    expect(result.taxRate.rate).toBeCloseTo(0.0825, 4);
  });

  it('should query tax rates (public)', async () => {
    const { body } = await gql(app).send(TAX_RATES);

    const rates = extractData<{ id: string; name: string; rate: number }[]>(body, 'taxRates');
    expect(rates.length).toBeGreaterThanOrEqual(1);
  });

  // ── Discounts ──────────────────────────────────────────

  it('should create a discount', async () => {
    const { body } = await gql(app).send(
      CREATE_DISCOUNT,
      {
        input: {
          name: 'Holiday 15%',
          type: 'PERCENTAGE',
          value: 15,
          scope: 'ORDER',
          isActive: true,
          minimumOrderAmount: 5000,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      discount: { id: string; name: string; type: string; value: number; isActive: boolean };
    }>(body, 'createDiscount');

    expect(result.discount.name).toBe('Holiday 15%');
    expect(result.discount.type).toBe('PERCENTAGE');
    expect(result.discount.value).toBe(15);
    discountId = result.discount.id;
  });

  it('should update a discount', async () => {
    const { body } = await gql(app).send(
      UPDATE_DISCOUNT,
      { id: discountId, input: { name: 'Holiday 20%', value: 20 } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      discount: { id: string; name: string; value: number };
    }>(body, 'updateDiscount');

    expect(result.discount.name).toBe('Holiday 20%');
    expect(result.discount.value).toBe(20);
  });

  // ── Coupons ────────────────────────────────────────────

  it('should create a coupon', async () => {
    const { body } = await gql(app).send(
      CREATE_COUPON,
      { input: { discountId, code: 'HOLIDAY20', usageLimit: 100, isActive: true } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      coupon: { id: string; code: string; isActive: boolean; usageLimit: number };
    }>(body, 'createCoupon');

    expect(result.coupon.code).toBe('HOLIDAY20');
    expect(result.coupon.isActive).toBe(true);
    expect(result.coupon.usageLimit).toBe(100);
    couponId = result.coupon.id;
  });

  it('should deactivate a coupon', async () => {
    const { body } = await gql(app).send(
      DEACTIVATE_COUPON,
      { id: couponId },
      { token: adminToken },
    );

    const result = expectSuccess<{
      coupon: { id: string; code: string; isActive: boolean };
    }>(body, 'deactivateCoupon');

    expect(result.coupon.isActive).toBe(false);
  });
});
