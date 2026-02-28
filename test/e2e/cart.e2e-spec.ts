import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_CART,
  CART,
  ADD_TO_CART,
  UPDATE_CART_ITEM,
  REMOVE_CART_ITEM,
  APPLY_COUPON,
  REMOVE_COUPON,
  CLEAR_CART,
} from '../helpers/graphql/cart.queries.js';
import { CREATE_CATEGORY, CREATE_PRODUCT, CREATE_VARIANT, PUBLISH_PRODUCT } from '../helpers/graphql/catalog.queries.js';
import { CREATE_WAREHOUSE, ADJUST_STOCK } from '../helpers/graphql/inventory.queries.js';
import { CREATE_DISCOUNT, CREATE_COUPON } from '../helpers/graphql/pricing.queries.js';

describe('Cart E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let variantId: string;
  let cartId: string;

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

    // Create category + product + variant + warehouse + stock
    const { body: catBody } = await gql(app).send(
      CREATE_CATEGORY,
      { input: { name: 'Shoes' } },
      { token: adminToken },
    );
    const categoryId = expectSuccess<{ category: { id: string } }>(catBody, 'createCategory').category.id;

    const { body: prodBody } = await gql(app).send(
      CREATE_PRODUCT,
      { input: { name: 'Running Shoe', categoryIds: [categoryId] } },
      { token: adminToken },
    );
    const productId = expectSuccess<{ product: { id: string } }>(prodBody, 'createProduct').product.id;

    const { body: varBody } = await gql(app).send(
      CREATE_VARIANT,
      {
        productId,
        input: {
          sku: 'SHOE-001',
          name: 'Running Shoe - Size 10',
          prices: [{ currencyCode: 'USD', amount: 9900 }],
        },
      },
      { token: adminToken },
    );
    variantId = expectSuccess<{ variant: { id: string } }>(varBody, 'createProductVariant').variant.id;

    await gql(app).send(PUBLISH_PRODUCT, { id: productId }, { token: adminToken });

    const { body: whBody } = await gql(app).send(
      CREATE_WAREHOUSE,
      { input: { name: 'Main WH', code: 'MAIN' } },
      { token: adminToken },
    );
    const warehouseId = expectSuccess<{ warehouse: { id: string } }>(whBody, 'createWarehouse').warehouse.id;

    await gql(app).send(
      ADJUST_STOCK,
      { input: { variantId, warehouseId, quantity: 100, type: 'RECEIPT' } },
      { token: adminToken },
    );
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  it('should create a cart', async () => {
    const { body } = await gql(app).send(CREATE_CART, { input: { currencyCode: 'USD' } });

    const result = expectSuccess<{
      cart: { id: string; currencyCode: string; itemCount: number };
      token: string;
    }>(body, 'createCart');

    expect(result.cart.currencyCode).toBe('USD');
    expect(result.cart.itemCount).toBe(0);
    expect(result.token).toBeDefined();
    cartId = result.cart.id;
  });

  it('should add item to cart', async () => {
    const { body } = await gql(app).send(ADD_TO_CART, {
      input: { cartId, variantId, quantity: 2 },
    });

    const result = expectSuccess<{
      cart: { id: string; itemCount: number; items: { variantId: string; quantity: number }[] };
    }>(body, 'addToCart');

    expect(result.cart.itemCount).toBe(2);
    expect(result.cart.items).toHaveLength(1);
    expect(result.cart.items[0].quantity).toBe(2);
  });

  it('should query cart with totals', async () => {
    const { body } = await gql(app).send(CART, { id: cartId });

    const cart = extractData<{
      id: string;
      subtotal: number;
      total: number;
      itemCount: number;
    }>(body, 'cart');

    expect(cart.id).toBe(cartId);
    expect(cart.itemCount).toBe(2);
    expect(cart.subtotal).toBe(19800); // 2 × 9900
    expect(cart.total).toBeGreaterThan(0);
  });

  it('should update cart item quantity', async () => {
    const { body } = await gql(app).send(UPDATE_CART_ITEM, {
      input: { cartId, variantId, quantity: 3 },
    });

    const result = expectSuccess<{
      cart: { itemCount: number; items: { quantity: number }[] };
    }>(body, 'updateCartItem');

    expect(result.cart.itemCount).toBe(3);
    expect(result.cart.items[0].quantity).toBe(3);
  });

  it('should remove cart item', async () => {
    const { body } = await gql(app).send(REMOVE_CART_ITEM, { cartId, variantId });

    const result = expectSuccess<{
      cart: { itemCount: number; items: unknown[] };
    }>(body, 'removeCartItem');

    expect(result.cart.itemCount).toBe(0);
    expect(result.cart.items).toHaveLength(0);
  });

  it('should add item back', async () => {
    const { body } = await gql(app).send(ADD_TO_CART, {
      input: { cartId, variantId, quantity: 1 },
    });

    const result = expectSuccess<{
      cart: { itemCount: number };
    }>(body, 'addToCart');

    expect(result.cart.itemCount).toBe(1);
  });

  it('should apply a coupon', async () => {
    // Create discount + coupon first
    const { body: discBody } = await gql(app).send(
      CREATE_DISCOUNT,
      {
        input: {
          name: '10% Off',
          type: 'PERCENTAGE',
          value: 10,
          scope: 'ORDER',
          isActive: true,
        },
      },
      { token: adminToken },
    );
    const discountId = expectSuccess<{ discount: { id: string } }>(discBody, 'createDiscount').discount.id;

    await gql(app).send(
      CREATE_COUPON,
      { input: { discountId, code: 'SAVE10', isActive: true } },
      { token: adminToken },
    );

    const { body } = await gql(app).send(APPLY_COUPON, { cartId, code: 'SAVE10' });

    const result = expectSuccess<{
      cart: { discountTotal: number; total: number };
    }>(body, 'applyCoupon');

    expect(result.cart.discountTotal).toBeGreaterThan(0);
  });

  it('should remove a coupon', async () => {
    const { body } = await gql(app).send(REMOVE_COUPON, { cartId, code: 'SAVE10' });

    const result = expectSuccess<{
      cart: { discountTotal: number };
    }>(body, 'removeCoupon');

    expect(result.cart.discountTotal).toBe(0);
  });

  it('should clear the cart', async () => {
    const { body } = await gql(app).send(CLEAR_CART, { cartId });

    const result = expectSuccess<{ success: boolean }>(body, 'clearCart');
    expect(result.success).toBe(true);
  });
});
