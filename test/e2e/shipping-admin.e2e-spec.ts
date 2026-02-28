import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_SHIPPING_ZONE,
  SHIPPING_ZONES,
  CREATE_SHIPPING_METHOD,
  CREATE_SHIPPING_RATE,
  AVAILABLE_SHIPPING_METHODS,
  CREATE_FULFILLMENT,
  UPDATE_FULFILLMENT_STATUS,
} from '../helpers/graphql/shipping.queries.js';

describe('Shipping Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let zoneId: string;
  let methodId: string;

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
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  it('should create a shipping zone', async () => {
    const { body } = await gql(app).send(
      CREATE_SHIPPING_ZONE,
      { input: { name: 'North America', countryCodes: ['US', 'CA'] } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      shippingZone: { id: string; name: string; countryCodes: string[] };
    }>(body, 'createShippingZone');

    expect(result.shippingZone.name).toBe('North America');
    expect(result.shippingZone.countryCodes).toEqual(['US', 'CA']);
    zoneId = result.shippingZone.id;
  });

  it('should query shipping zones', async () => {
    const { body } = await gql(app).send(SHIPPING_ZONES, {}, { token: adminToken });

    const zones = extractData<{ id: string; name: string }[]>(body, 'shippingZones');
    expect(zones.length).toBeGreaterThanOrEqual(1);
    expect(zones.some((z) => z.name === 'North America')).toBe(true);
  });

  it('should create a shipping method', async () => {
    const { body } = await gql(app).send(
      CREATE_SHIPPING_METHOD,
      {
        input: {
          name: 'Express Shipping',
          carrier: 'FedEx',
          minDeliveryDays: 1,
          maxDeliveryDays: 3,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      shippingMethod: { id: string; name: string; carrier: string; minDeliveryDays: number };
    }>(body, 'createShippingMethod');

    expect(result.shippingMethod.name).toBe('Express Shipping');
    expect(result.shippingMethod.carrier).toBe('FedEx');
    methodId = result.shippingMethod.id;
  });

  it('should create a shipping rate', async () => {
    const { body } = await gql(app).send(
      CREATE_SHIPPING_RATE,
      {
        input: {
          shippingMethodId: methodId,
          shippingZoneId: zoneId,
          price: 1299,
          currencyCode: 'USD',
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      shippingRate: { id: string; price: number; currencyCode: string };
    }>(body, 'createShippingRate');

    expect(result.shippingRate.price).toBe(1299);
    expect(result.shippingRate.currencyCode).toBe('USD');
  });

  it('should query available shipping methods (public)', async () => {
    const { body } = await gql(app).send(AVAILABLE_SHIPPING_METHODS, {
      countryCode: 'US',
      subtotal: 5000,
      currencyCode: 'USD',
    });

    const methods = extractData<{ shippingMethodId: string; name: string; price: number }[]>(
      body,
      'availableShippingMethods',
    );

    expect(methods.length).toBeGreaterThanOrEqual(1);
    const express = methods.find((m) => m.name === 'Express Shipping');
    expect(express).toBeDefined();
    expect(express!.price).toBe(1299);
  });

  it('should create a fulfillment', async () => {
    // Seed an order via Prisma for fulfillment testing
    const customer = await prisma.customer.create({
      data: {
        email: 'fulfillment@test.local',
        passwordHash: 'notused',
        firstName: 'Ful',
        lastName: 'Fill',
      },
    });

    const shippingAddr = await prisma.orderAddressSnapshot.create({
      data: {
        firstName: 'Ful',
        lastName: 'Fill',
        line1: '100 Ship St',
        city: 'Portland',
        postalCode: '97201',
        countryCode: 'US',
      },
    });

    const billingAddr = await prisma.orderAddressSnapshot.create({
      data: {
        firstName: 'Ful',
        lastName: 'Fill',
        line1: '100 Ship St',
        city: 'Portland',
        postalCode: '97201',
        countryCode: 'US',
      },
    });

    const order = await prisma.order.create({
      data: {
        number: `ORD-TEST-${Date.now()}`,
        customerId: customer.id,
        email: 'fulfillment@test.local',
        status: 'PLACED',
        shippingAddressId: shippingAddr.id,
        billingAddressId: billingAddr.id,
        shippingMethodName: 'Express Shipping',
        currencyCode: 'USD',
        subtotal: 5000,
        shippingTotal: 1299,
        taxTotal: 0,
        discountTotal: 0,
        grandTotal: 6299,
      },
    });

    const orderItem = await prisma.orderItem.create({
      data: {
        orderId: order.id,
        variantId: null,
        productName: 'Test Product',
        variantName: 'Test Variant',
        sku: 'TEST-SKU',
        quantity: 2,
        unitPrice: 2500,
        lineTotal: 5000,
      },
    });

    const { body } = await gql(app).send(
      CREATE_FULFILLMENT,
      {
        input: {
          orderId: order.id,
          items: [{ orderItemId: orderItem.id, quantity: 2 }],
          trackingNumber: 'TRACK123',
          carrier: 'FedEx',
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      fulfillment: { id: string; orderId: string; status: string; trackingNumber: string };
    }>(body, 'createFulfillment');

    expect(result.fulfillment.orderId).toBe(order.id);
    expect(result.fulfillment.trackingNumber).toBe('TRACK123');
    expect(result.fulfillment.status).toBe('PENDING');

    // Store for next test
    (globalThis as Record<string, unknown>).__fulfillmentId = result.fulfillment.id;
  });

  it('should update fulfillment status', async () => {
    const fulfillmentId = (globalThis as Record<string, unknown>).__fulfillmentId as string;

    const { body } = await gql(app).send(
      UPDATE_FULFILLMENT_STATUS,
      { fulfillmentId, status: 'SHIPPED' },
      { token: adminToken },
    );

    const result = expectSuccess<{
      fulfillment: { id: string; status: string };
    }>(body, 'updateFulfillmentStatus');

    expect(result.fulfillment.status).toBe('SHIPPED');
  });
});
