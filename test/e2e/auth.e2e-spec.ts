import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { gql, extractData, extractCookie, getCookieValue } from '../helpers/gql.helper.js';
import {
  REGISTER_CUSTOMER,
  LOGIN_CUSTOMER,
  REFRESH_TOKEN,
  LOGOUT_CUSTOMER,
  ADMIN_LOGIN,
  ADMIN_REFRESH_TOKEN,
  ADMIN_LOGOUT,
} from '../helpers/graphql/auth.queries.js';
import { ME } from '../helpers/graphql/customer-profile.queries.js';

describe('Auth E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = await getTestPrisma();
    await truncateAllTables();
    await seedBaseData(prisma);
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  // ── Customer Auth ────────────────────────────────────────

  let customerAccessToken: string;
  let customerRefreshCookie: string;

  it('should register a customer and return accessToken + refresh cookie', async () => {
    const { body, headers } = await gql(app).send(REGISTER_CUSTOMER, {
      input: {
        email: 'john@test.local',
        password: 'TestPass1',
        firstName: 'John',
        lastName: 'Doe',
      },
    });

    const result = extractData<{
      __typename: string;
      customer: { id: string; email: string; firstName: string };
      accessToken: string;
    }>(body, 'registerCustomer');

    expect(result.__typename).toBe('RegisterSuccess');
    expect(result.customer.email).toBe('john@test.local');
    expect(result.customer.firstName).toBe('John');
    expect(result.accessToken).toBeDefined();

    const cookie = extractCookie(headers, 'refresh_token');
    expect(cookie).toBeDefined();

    customerAccessToken = result.accessToken;
    customerRefreshCookie = cookie ? getCookieValue(cookie) : '';
  });

  it('should reject registration with invalid input', async () => {
    const { body } = await gql(app).send(REGISTER_CUSTOMER, {
      input: {
        email: 'invalid-email',
        password: 'short',
        firstName: '',
        lastName: 'Doe',
      },
    });

    const result = extractData<{ __typename: string }>(body, 'registerCustomer');
    expect(result.__typename).toBe('GqlValidationError');
  });

  it('should login an existing customer', async () => {
    const { body, headers } = await gql(app).send(LOGIN_CUSTOMER, {
      input: { email: 'john@test.local', password: 'TestPass1' },
    });

    const result = extractData<{
      __typename: string;
      customer: { id: string; email: string };
      accessToken: string;
    }>(body, 'loginCustomer');

    expect(result.__typename).toBe('LoginSuccess');
    expect(result.customer.email).toBe('john@test.local');
    expect(result.accessToken).toBeDefined();

    const cookie = extractCookie(headers, 'refresh_token');
    expect(cookie).toBeDefined();

    customerAccessToken = result.accessToken;
    customerRefreshCookie = cookie ? getCookieValue(cookie) : '';
  });

  it('should reject login with wrong password', async () => {
    const { body } = await gql(app).send(LOGIN_CUSTOMER, {
      input: { email: 'john@test.local', password: 'WrongPass1' },
    });

    const result = extractData<{ __typename: string }>(body, 'loginCustomer');
    expect(result.__typename).toBe('AuthenticationError');
  });

  it('should refresh customer token via cookie', async () => {
    const { body, headers } = await gql(app).send(REFRESH_TOKEN, {}, { cookie: customerRefreshCookie });

    const result = extractData<{
      __typename: string;
      accessToken: string;
    }>(body, 'refreshToken');

    expect(result.__typename).toBe('RefreshTokenSuccess');
    expect(result.accessToken).toBeDefined();

    const newCookie = extractCookie(headers, 'refresh_token');
    if (newCookie) {
      customerRefreshCookie = getCookieValue(newCookie);
    }
    customerAccessToken = result.accessToken;
  });

  it('should logout customer and clear cookie', async () => {
    const { body, headers } = await gql(app).send(LOGOUT_CUSTOMER, {}, { cookie: customerRefreshCookie });

    const result = extractData<{ success: boolean }>(body, 'logoutCustomer');
    expect(result.success).toBe(true);

    const cookie = extractCookie(headers, 'refresh_token');
    if (cookie) {
      expect(cookie).toContain('Max-Age=0');
    }
  });

  // ── Admin Auth ───────────────────────────────────────────

  let adminAccessToken: string;
  let adminRefreshCookie: string;

  it('should login admin and return accessToken + admin_refresh_token cookie', async () => {
    const { body, headers } = await gql(app).send(ADMIN_LOGIN, {
      input: { email: 'admin@efluxcom.local', password: 'AdminPassword1' },
    });

    const result = extractData<{
      __typename: string;
      admin: { id: string; email: string; roles: { name: string }[] };
      accessToken: string;
    }>(body, 'adminLogin');

    expect(result.__typename).toBe('AdminLoginSuccess');
    expect(result.admin.email).toBe('admin@efluxcom.local');
    expect(result.admin.roles).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'admin' })]));
    expect(result.accessToken).toBeDefined();

    const cookie = extractCookie(headers, 'admin_refresh_token');
    expect(cookie).toBeDefined();

    adminAccessToken = result.accessToken;
    adminRefreshCookie = cookie ? getCookieValue(cookie) : '';
  });

  it('should refresh admin token', async () => {
    const { body, headers } = await gql(app).send(ADMIN_REFRESH_TOKEN, {}, { cookie: adminRefreshCookie });

    const result = extractData<{
      __typename: string;
      accessToken: string;
    }>(body, 'adminRefreshToken');

    expect(result.__typename).toBe('RefreshTokenSuccess');
    expect(result.accessToken).toBeDefined();

    const newCookie = extractCookie(headers, 'admin_refresh_token');
    if (newCookie) {
      adminRefreshCookie = getCookieValue(newCookie);
    }
    adminAccessToken = result.accessToken;
  });

  it('should logout admin', async () => {
    const { body } = await gql(app).send(ADMIN_LOGOUT, {}, { cookie: adminRefreshCookie });

    const result = extractData<{ success: boolean }>(body, 'adminLogout');
    expect(result.success).toBe(true);
  });

  it('should deny access to protected query without token', async () => {
    const { body } = await gql(app).send(ME);

    expect(body.data?.me).toBeNull();
  });
});
