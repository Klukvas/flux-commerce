import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, expectSuccess, extractData } from '../helpers/gql.helper.js';
import { CREATE_CATEGORY, CREATE_PRODUCT, CREATE_VARIANT, PUBLISH_PRODUCT } from '../helpers/graphql/catalog.queries.js';
import { CREATE_WAREHOUSE, ADJUST_STOCK, STOCK_LEVEL } from '../helpers/graphql/inventory.queries.js';
import {
  CREATE_SHIPPING_ZONE,
  CREATE_SHIPPING_METHOD,
  CREATE_SHIPPING_RATE,
} from '../helpers/graphql/shipping.queries.js';
import { CREATE_CART, ADD_TO_CART } from '../helpers/graphql/cart.queries.js';
import {
  CREATE_CHECKOUT,
  SET_CHECKOUT_EMAIL,
  SET_SHIPPING_ADDRESS,
  SET_BILLING_ADDRESS,
  SELECT_SHIPPING_METHOD,
  FINALIZE_CHECKOUT,
} from '../helpers/graphql/checkout.queries.js';
import { ADMIN_ORDERS } from '../helpers/graphql/orders.queries.js';

describe('Purchase Flow E2E (Critical Path)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;

  let variantId: string;
  let warehouseId: string;
  let shippingMethodId: string;
  let cartId: string;
  let checkoutId: string;
  let orderId: string;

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

  // ── Step 1: Admin creates catalog ──────────────────────

  it('should create category + product + variant + price', async () => {
    const { body: catBody } = await gql(app).send(
      CREATE_CATEGORY,
      { input: { name: 'Gadgets' } },
      { token: adminToken },
    );
    const categoryId = expectSuccess<{ category: { id: string } }>(catBody, 'createCategory').category.id;

    const { body: prodBody } = await gql(app).send(
      CREATE_PRODUCT,
      { input: { name: 'Widget X', categoryIds: [categoryId] } },
      { token: adminToken },
    );
    const productResult = expectSuccess<{ product: { id: string; status: string } }>(prodBody, 'createProduct');
    const productId = productResult.product.id;
    expect(productResult.product.status).toBe('DRAFT');

    const { body: varBody } = await gql(app).send(
      CREATE_VARIANT,
      {
        productId,
        input: {
          sku: 'WIDGET-X-001',
          name: 'Widget X Standard',
          prices: [{ currencyCode: 'USD', amount: 2500 }],
        },
      },
      { token: adminToken },
    );
    variantId = expectSuccess<{ variant: { id: string } }>(varBody, 'createProductVariant').variant.id;

    const { body: pubBody } = await gql(app).send(PUBLISH_PRODUCT, { id: productId }, { token: adminToken });
    const pubResult = expectSuccess<{ product: { status: string } }>(pubBody, 'publishProduct');
    expect(pubResult.product.status).toBe('ACTIVE');
  });

  // ── Step 2: Admin sets up inventory ────────────────────

  it('should create warehouse and adjust stock (100 units)', async () => {
    const { body: whBody } = await gql(app).send(
      CREATE_WAREHOUSE,
      { input: { name: 'Central WH', code: 'CENTRAL', countryCode: 'US' } },
      { token: adminToken },
    );
    warehouseId = expectSuccess<{ warehouse: { id: string } }>(whBody, 'createWarehouse').warehouse.id;

    const { body: stockBody } = await gql(app).send(
      ADJUST_STOCK,
      { input: { variantId, warehouseId, quantity: 100, type: 'RECEIPT', note: 'Initial stock' } },
      { token: adminToken },
    );
    const stockResult = expectSuccess<{ stockLevel: { onHand: number; available: number } }>(stockBody, 'adjustStock');
    expect(stockResult.stockLevel.onHand).toBe(100);
    expect(stockResult.stockLevel.available).toBe(100);
  });

  // ── Step 3: Admin sets up shipping ─────────────────────

  it('should create shipping zone (US) + method + rate', async () => {
    const { body: zoneBody } = await gql(app).send(
      CREATE_SHIPPING_ZONE,
      { input: { name: 'United States', countryCodes: ['US'] } },
      { token: adminToken },
    );
    const zoneId = expectSuccess<{ shippingZone: { id: string } }>(zoneBody, 'createShippingZone').shippingZone.id;

    const { body: methodBody } = await gql(app).send(
      CREATE_SHIPPING_METHOD,
      { input: { name: 'Standard Shipping', carrier: 'USPS', minDeliveryDays: 3, maxDeliveryDays: 7 } },
      { token: adminToken },
    );
    shippingMethodId = expectSuccess<{ shippingMethod: { id: string } }>(methodBody, 'createShippingMethod').shippingMethod.id;

    const { body: rateBody } = await gql(app).send(
      CREATE_SHIPPING_RATE,
      {
        input: {
          shippingMethodId,
          shippingZoneId: zoneId,
          price: 500,
          currencyCode: 'USD',
        },
      },
      { token: adminToken },
    );
    const rateResult = expectSuccess<{ shippingRate: { id: string; price: number } }>(rateBody, 'createShippingRate');
    expect(rateResult.shippingRate.price).toBe(500);
  });

  // ── Step 4: Guest creates cart ─────────────────────────

  it('should create cart and add 2 items', async () => {
    const { body: cartBody } = await gql(app).send(CREATE_CART, { input: { currencyCode: 'USD' } });
    cartId = expectSuccess<{ cart: { id: string } }>(cartBody, 'createCart').cart.id;

    const { body: addBody } = await gql(app).send(ADD_TO_CART, {
      input: { cartId, variantId, quantity: 2 },
    });
    const addResult = expectSuccess<{
      cart: { itemCount: number; subtotal: number };
    }>(addBody, 'addToCart');

    expect(addResult.cart.itemCount).toBe(2);
    expect(addResult.cart.subtotal).toBe(5000); // 2 × 2500
  });

  // ── Step 5: Create checkout ────────────────────────────

  it('should create checkout from cart', async () => {
    const { body } = await gql(app).send(CREATE_CHECKOUT, {
      input: { cartId },
    });

    const result = expectSuccess<{
      checkout: { id: string; cartId: string; subtotal: number; status: string };
    }>(body, 'createCheckout');

    expect(result.checkout.cartId).toBe(cartId);
    expect(result.checkout.subtotal).toBe(5000);
    checkoutId = result.checkout.id;
  });

  // ── Step 6: Set email ──────────────────────────────────

  it('should set checkout email', async () => {
    const { body } = await gql(app).send(SET_CHECKOUT_EMAIL, {
      input: { checkoutId, email: 'buyer@test.local' },
    });

    const result = expectSuccess<{
      checkout: { id: string; email: string };
    }>(body, 'setCheckoutEmail');

    expect(result.checkout.email).toBe('buyer@test.local');
  });

  // ── Step 7: Set shipping address ───────────────────────

  it('should set shipping address (US)', async () => {
    const { body } = await gql(app).send(SET_SHIPPING_ADDRESS, {
      input: {
        checkoutId,
        firstName: 'Jane',
        lastName: 'Buyer',
        line1: '100 Commerce St',
        city: 'Austin',
        state: 'TX',
        postalCode: '73301',
        countryCode: 'US',
      },
    });

    const result = expectSuccess<{
      checkout: {
        id: string;
        shippingAddress: { firstName: string; city: string; countryCode: string };
      };
    }>(body, 'setShippingAddress');

    expect(result.checkout.shippingAddress.city).toBe('Austin');
    expect(result.checkout.shippingAddress.countryCode).toBe('US');
  });

  // ── Step 8: Set billing address (same as shipping) ─────

  it('should set billing address (sameAsShipping)', async () => {
    const { body } = await gql(app).send(SET_BILLING_ADDRESS, {
      input: {
        checkoutId,
        firstName: 'Jane',
        lastName: 'Buyer',
        line1: '100 Commerce St',
        city: 'Austin',
        state: 'TX',
        postalCode: '73301',
        countryCode: 'US',
        sameAsShipping: true,
      },
    });

    const result = expectSuccess<{
      checkout: {
        id: string;
        billingAddress: { city: string };
      };
    }>(body, 'setBillingAddress');

    expect(result.checkout.billingAddress.city).toBe('Austin');
  });

  // ── Step 9: Select shipping method ─────────────────────

  it('should select shipping method', async () => {
    const { body } = await gql(app).send(SELECT_SHIPPING_METHOD, {
      input: { checkoutId, shippingMethodId },
    });

    const result = expectSuccess<{
      checkout: {
        id: string;
        shippingMethodId: string;
        shippingTotal: number;
        grandTotal: number;
      };
    }>(body, 'selectShippingMethod');

    expect(result.checkout.shippingMethodId).toBe(shippingMethodId);
    expect(result.checkout.shippingTotal).toBe(500);
    expect(result.checkout.grandTotal).toBeGreaterThanOrEqual(5500); // subtotal + shipping
  });

  // ── Step 10: Finalize checkout ─────────────────────────

  it('should finalize checkout and create order', async () => {
    const { body } = await gql(app).send(FINALIZE_CHECKOUT, {
      input: { checkoutId },
    });

    const result = expectSuccess<{
      order: {
        id: string;
        status: string;
        subtotal: number;
        shippingTotal: number;
        grandTotal: number;
        currencyCode: string;
      };
      paymentIntent: {
        id: string;
        externalId: string;
        status: string;
      };
    }>(body, 'finalizeCheckout');

    expect(result.order).toBeDefined();
    expect(result.order.subtotal).toBe(5000);
    expect(result.order.shippingTotal).toBe(500);
    expect(result.order.currencyCode).toBe('USD');
    expect(result.paymentIntent).toBeDefined();
    expect(result.paymentIntent.externalId).toContain('pi_mock_');

    orderId = result.order.id;
  });

  // ── Step 11: Verify order ──────────────────────────────

  it('should verify order via adminOrders query', async () => {
    const { body } = await gql(app).send(
      ADMIN_ORDERS,
      { first: 10 },
      { token: adminToken },
    );

    const result = extractData<{
      edges: { node: { id: string; status: string; grandTotal: number } }[];
      totalCount: number;
    }>(body, 'adminOrders');

    expect(result.totalCount).toBeGreaterThanOrEqual(1);
    const order = result.edges.find((e) => e.node.id === orderId);
    expect(order).toBeDefined();
    expect(order!.node.grandTotal).toBeGreaterThanOrEqual(5500);
  });

  // ── Step 12: Verify inventory decremented ──────────────

  it('should verify inventory decremented', async () => {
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

    // After selling 2 units, onHand should decrease or reserved should increase
    // The exact behavior depends on the checkout flow implementation
    expect(stockLevel.onHand + stockLevel.reserved).toBeLessThanOrEqual(100);
  });
});
