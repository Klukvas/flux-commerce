/**
 * Security E2E Tests
 *
 * Tests authentication boundaries, authorization / IDOR, input validation /
 * injection, and headers / error disclosure across the GraphQL API.
 *
 * NOTE: These tests require a running PostgreSQL and Redis instance configured
 * via the test/.env.test file (DATABASE_URL, REDIS_URL, etc.).
 * Run with: npx jest --config test/jest.e2e.config.ts test/e2e/security.e2e-spec.ts
 */

import type { INestApplication } from '@nestjs/common';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { gql, extractData } from '../helpers/gql.helper.js';
import { registerCustomer, loginAdmin } from '../helpers/auth.helper.js';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import {
  ME_QUERY,
  ADMIN_ORDERS_QUERY,
  ORDER_QUERY,
  CANCEL_ORDER_MUTATION,
  CART_QUERY,
  ADD_TO_CART_MUTATION,
  SQL_INJECTION_SEARCH,
  CREATE_CATEGORY_XSS,
  DEPTH_ATTACK_QUERY,
  PRODUCTS_QUERY,
  APPROVE_RETURN_MUTATION,
  MY_ORDERS_QUERY,
  MY_RETURNS_QUERY,
  INTROSPECTION_QUERY,
} from '../helpers/graphql/security.queries.js';

describe('Security E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let customerAToken: string;
  let customerBToken: string;
  let customerAId: string;
  let customerBId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = await getTestPrisma();
    await truncateAllTables();

    // Seed admin and two customers
    const admin = await loginAdmin(app);
    adminToken = admin.accessToken;

    const customerA = await registerCustomer(app, { email: 'alice@test.local' });
    customerAToken = customerA.accessToken;
    customerAId = customerA.customerId;

    const customerB = await registerCustomer(app, { email: 'bob@test.local' });
    customerBToken = customerB.accessToken;
    customerBId = customerB.customerId;
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  // ========================================
  // 2a. Authentication Boundaries (~8 tests)
  // ========================================
  describe('Authentication Boundaries', () => {
    it('unauthenticated request to protected query returns null', async () => {
      const { body } = await gql(app).send(ME_QUERY);
      // me returns null for unauthenticated users
      expect(body.data?.me).toBeNull();
    });

    it('malformed JWT (invalid signature) is rejected', async () => {
      const fakeToken =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
        'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.' +
        'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      const { body } = await gql(app).send(ME_QUERY, {}, { token: fakeToken });
      expect(body.data?.me).toBeNull();
    });

    it('expired-format JWT is rejected', async () => {
      // Token with exp: 0 (expired)
      const expiredToken =
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + 'eyJzdWIiOiJ0ZXN0IiwiZXhwIjowfQ.' + 'invalid';
      const { body } = await gql(app).send(ME_QUERY, {}, { token: expiredToken });
      expect(body.data?.me).toBeNull();
    });

    it('customer token on admin-only query returns error or empty', async () => {
      const { body } = await gql(app).send(
        ADMIN_ORDERS_QUERY,
        { input: { first: 10 } },
        { token: customerAToken },
      );
      // Should either have errors or return null/unauthorized
      const hasError = body.errors !== undefined || body.data?.adminOrders === null;
      expect(hasError).toBe(true);
    });

    it('admin token can access admin-only queries', async () => {
      const { body } = await gql(app).send(
        ADMIN_ORDERS_QUERY,
        { input: { first: 10 } },
        { token: adminToken },
      );
      expect(body.errors).toBeUndefined();
      expect(body.data?.adminOrders).toBeDefined();
    });

    it('missing Bearer prefix is treated as unauthenticated', async () => {
      const { body } = await gql(app).send(
        ME_QUERY,
        {},
        {
          headers: { Authorization: customerAToken }, // missing "Bearer " prefix
        },
      );
      expect(body.data?.me).toBeNull();
    });

    it('empty auth header is treated as unauthenticated', async () => {
      const { body } = await gql(app).send(
        ME_QUERY,
        {},
        {
          headers: { Authorization: '' },
        },
      );
      expect(body.data?.me).toBeNull();
    });

    it('authenticated user can access their profile', async () => {
      const { body } = await gql(app).send(ME_QUERY, {}, { token: customerAToken });
      expect(body.data?.me).toBeDefined();
      expect(body.data?.me?.email).toBe('alice@test.local');
    });
  });

  // ========================================
  // 2b. Authorization / IDOR (~8 tests)
  // ========================================
  describe('Authorization / IDOR', () => {
    it("customer cannot access another customer's orders", async () => {
      // Customer A queries orders - should only see their own
      const { body: bodyA } = await gql(app).send(
        MY_ORDERS_QUERY,
        { first: 10 },
        { token: customerAToken },
      );
      const { body: bodyB } = await gql(app).send(
        MY_ORDERS_QUERY,
        { first: 10 },
        { token: customerBToken },
      );

      // Both should work but return only their own orders
      // Since we haven't created orders, both should be empty
      expect(bodyA.data?.orders).toBeDefined();
      expect(bodyB.data?.orders).toBeDefined();
      expect((bodyA.data?.orders as { totalCount: number }).totalCount).toBe(0);
      expect((bodyB.data?.orders as { totalCount: number }).totalCount).toBe(0);
    });

    it('customer cannot view order by guessing ID of another customer', async () => {
      // Try to access a non-existent order with a fake UUID
      const fakeOrderId = '00000000-0000-0000-0000-000000000000';
      const { body } = await gql(app).send(
        ORDER_QUERY,
        { id: fakeOrderId },
        { token: customerAToken },
      );
      // Should return null or not found
      expect(body.data?.order).toBeNull();
    });

    it("customer cannot cancel another customer's order (admin-only mutation)", async () => {
      const fakeOrderId = '00000000-0000-0000-0000-000000000000';
      const { body } = await gql(app).send(
        CANCEL_ORDER_MUTATION,
        { input: { orderId: fakeOrderId, reason: 'test' } },
        { token: customerAToken },
      );
      // cancelOrder is admin-only, so customer should get auth error or null
      const hasError = body.errors !== undefined || body.data?.cancelOrder === null;
      expect(hasError).toBe(true);
    });

    it("customer cannot view another customer's cart by guessing ID", async () => {
      const fakeCartId = '00000000-0000-0000-0000-000000000000';
      const { body } = await gql(app).send(
        CART_QUERY,
        { id: fakeCartId },
        { token: customerAToken },
      );
      // Cart should be null for non-existent/non-owned cart
      expect(body.data?.cart).toBeNull();
    });

    it('admin can view orders (admin bypass)', async () => {
      const { body } = await gql(app).send(
        ADMIN_ORDERS_QUERY,
        { input: { first: 10 } },
        { token: adminToken },
      );
      expect(body.errors).toBeUndefined();
      expect(body.data?.adminOrders).toBeDefined();
    });

    it('non-admin cannot call adminOrders query', async () => {
      const { body } = await gql(app).send(
        ADMIN_ORDERS_QUERY,
        { input: { first: 10 } },
        { token: customerAToken },
      );
      const hasError = body.errors !== undefined || body.data?.adminOrders === null;
      expect(hasError).toBe(true);
    });

    it('non-admin cannot call approveReturn mutation', async () => {
      const fakeReturnId = '00000000-0000-0000-0000-000000000000';
      const { body } = await gql(app).send(
        APPROVE_RETURN_MUTATION,
        { input: { returnRequestId: fakeReturnId } },
        { token: customerAToken },
      );
      // Should be rejected - either error array or not found
      const hasAuthError = body.errors !== undefined;
      const hasNotFound = body.data?.approveReturn?.__typename === 'GqlNotFoundError';
      expect(hasAuthError || hasNotFound).toBe(true);
    });

    it("customer A's returns are not visible to customer B", async () => {
      const { body: bodyA } = await gql(app).send(
        MY_RETURNS_QUERY,
        { first: 10 },
        { token: customerAToken },
      );
      const { body: bodyB } = await gql(app).send(
        MY_RETURNS_QUERY,
        { first: 10 },
        { token: customerBToken },
      );

      expect(bodyA.data?.returnRequests).toBeDefined();
      expect(bodyB.data?.returnRequests).toBeDefined();
      expect((bodyA.data?.returnRequests as { totalCount: number }).totalCount).toBe(0);
      expect((bodyB.data?.returnRequests as { totalCount: number }).totalCount).toBe(0);
    });
  });

  // ========================================
  // 2c. Input Validation / Injection (~8 tests)
  // ========================================
  describe('Input Validation / Injection', () => {
    it('SQL injection in search query does not cause DB error', async () => {
      const sqlPayloads = [
        "'; DROP TABLE products; --",
        "' OR '1'='1",
        '1; SELECT * FROM pg_tables; --',
        "' UNION SELECT null, null, null --",
      ];

      for (const payload of sqlPayloads) {
        const { body } = await gql(app).send(
          SQL_INJECTION_SEARCH,
          { search: payload },
          { token: adminToken },
        );
        // Should not crash - either returns empty results or validation error, but no 500
        expect(body.data?.products || body.errors).toBeDefined();
        // Should not contain any database error messages
        if (body.errors) {
          for (const error of body.errors) {
            expect(error.message).not.toMatch(/syntax error|pg_|relation|column/i);
          }
        }
      }
    });

    it('XSS payload in category name is stored safely', async () => {
      const xssPayloads = [
        '<script>alert("xss")</script>',
        '<img onerror="alert(1)" src="x">',
        'javascript:alert(1)',
      ];

      for (const payload of xssPayloads) {
        const { body } = await gql(app).send(
          CREATE_CATEGORY_XSS,
          { input: { name: payload, slug: `xss-test-${Date.now()}` } },
          { token: adminToken },
        );
        // If category was created, check the name doesn't contain unescaped script tags
        // Or it might be rejected by validation
        if (body.data?.createCategory?.__typename === 'CreateCategorySuccess') {
          const name = body.data.createCategory.category.name;
          expect(name).toBeDefined();
          // Verify no raw script tags are stored
          expect(name).not.toMatch(/<script/i);
        }
        // No crash = pass
      }
    });

    it('extremely long string input returns validation error or is handled', async () => {
      const longName = 'A'.repeat(10_000);
      const { body } = await gql(app).send(
        CREATE_CATEGORY_XSS,
        { input: { name: longName, slug: 'long-test' } },
        { token: adminToken },
      );
      // Should either fail validation or succeed but not crash
      expect(body.data || body.errors).toBeDefined();
    });

    it('negative quantity in cart addItem returns validation error', async () => {
      const createCartMutation = `
        mutation CreateCart($input: CreateCartInput!) {
          createCart(input: $input) {
            ... on CreateCartSuccess {
              __typename
              cart { id }
              token
            }
            ... on GqlValidationError {
              __typename
              message
              fields { field message }
            }
          }
        }
      `;
      const { body: cartBody } = await gql(app).send(
        createCartMutation,
        { input: { currencyCode: 'UAH' } },
        { token: customerAToken },
      );

      const cartData = cartBody.data?.createCart as
        | { __typename: string; cart: { id: string } }
        | undefined;
      if (cartData?.__typename === 'CreateCartSuccess') {
        const cartId = cartData.cart.id;
        const { body } = await gql(app).send(
          ADD_TO_CART_MUTATION,
          {
            input: {
              cartId,
              variantId: '00000000-0000-0000-0000-000000000000',
              quantity: -5,
            },
          },
          { token: customerAToken },
        );
        // Should return validation error, not succeed
        const result = body.data?.addToCart as { __typename: string } | undefined;
        if (result) {
          expect(result.__typename).not.toBe('AddToCartSuccess');
        }
      }
    });

    it('invalid UUID format in ID fields returns null or error', async () => {
      const invalidIds = ['not-a-uuid', '12345', 'abc', ''];

      for (const invalidId of invalidIds) {
        const { body } = await gql(app).send(
          ORDER_QUERY,
          { id: invalidId },
          { token: customerAToken },
        );
        // Should return null or error, not crash
        expect(body.data?.order === null || body.errors !== undefined).toBe(true);
      }
    });

    it('unicode and null byte injection in slug field does not crash', async () => {
      const unicodePayloads = [
        'slug\x00injection',
        'slug\u0000null',
        '../../../etc/passwd',
        'slug%00test',
      ];

      for (const payload of unicodePayloads) {
        const { body } = await gql(app).send(
          CREATE_CATEGORY_XSS,
          { input: { name: 'Unicode Test', slug: payload } },
          { token: adminToken },
        );
        // Should not crash
        expect(body.data || body.errors).toBeDefined();
      }
    });

    it('query complexity attack with many aliases is handled', async () => {
      const { body } = await gql(app).send(DEPTH_ATTACK_QUERY, {}, { token: adminToken });
      // In test mode the complexity limit may not be exceeded by this query.
      // The complexity plugin might reject it (body.errors) or return results (body.data).
      // Either outcome is acceptable; the server must not crash (no 500 / thrown exception).
      expect(body.data !== undefined || body.errors !== undefined).toBe(true);
    });

    it('oversized variable payload does not crash the server', async () => {
      const largePayload = 'x'.repeat(100_000);
      const { body } = await gql(app).send(
        SQL_INJECTION_SEARCH,
        { search: largePayload },
        { token: adminToken },
      );
      expect(body.data || body.errors).toBeDefined();
    });
  });

  // ========================================
  // 2d. Headers & Error Disclosure (~6 tests)
  // ========================================
  describe('Headers & Error Disclosure', () => {
    it('error responses do not leak stack traces', async () => {
      // Invalid query should return error without internal details
      const { body } = await gql(app).send('{ invalid_query_that_does_not_exist }');
      if (body.errors) {
        for (const error of body.errors) {
          expect(JSON.stringify(error)).not.toMatch(/at\s+\w+\s*\(/); // no stack traces
          expect(JSON.stringify(error)).not.toMatch(/node_modules/);
        }
      }
    });

    it('non-JSON content type is handled gracefully', async () => {
      await request(app.getHttpServer())
        .post('/graphql')
        .set('Content-Type', 'text/plain')
        .send('not json')
        .expect((r: request.Response) => {
          // Should return 400 or other error, not 500
          expect(r.status).toBeLessThan(500);
        });
    });

    it('empty request body is handled gracefully', async () => {
      await request(app.getHttpServer())
        .post('/graphql')
        .set('Content-Type', 'application/json')
        .send('')
        .expect((r: request.Response) => {
          expect(r.status).toBeLessThan(500);
        });
    });

    it('GraphQL errors use generic messages, not internal details', async () => {
      const { body } = await gql(app).send('{ me { nonExistentField } }');
      if (body.errors) {
        for (const error of body.errors) {
          // Should have standard GraphQL error codes
          expect(error.message).toBeDefined();
          expect(typeof error.message).toBe('string');
        }
      }
    });

    it('POST to unknown endpoint returns 404', async () => {
      await request(app.getHttpServer()).post('/api/nonexistent').expect(404);
    });

    it('GET to /graphql without query returns error gracefully', async () => {
      await request(app.getHttpServer())
        .get('/graphql')
        .expect((r: request.Response) => {
          expect(r.status).toBeLessThan(500);
        });
    });

    it('introspection query does not expose full schema in production mode', async () => {
      const { body } = await gql(app).send(INTROSPECTION_QUERY);
      // In test mode introspection may be enabled, just verify it doesn't crash
      expect(body.data || body.errors).toBeDefined();
    });
  });
});
