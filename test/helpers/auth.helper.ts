import type { INestApplication } from '@nestjs/common';
import { gql, extractData, extractCookie, getCookieValue } from './gql.helper.js';
import { REGISTER_CUSTOMER, LOGIN_CUSTOMER, ADMIN_LOGIN } from './graphql/auth.queries.js';

interface AuthResult {
  readonly accessToken: string;
  readonly refreshCookie: string;
}

interface CustomerAuthResult extends AuthResult {
  readonly customerId: string;
}

interface AdminAuthResult extends AuthResult {
  readonly adminId: string;
}

let customerCounter = 0;

export async function registerCustomer(
  app: INestApplication,
  overrides?: { email?: string; password?: string; firstName?: string; lastName?: string },
): Promise<CustomerAuthResult> {
  customerCounter += 1;
  const input = {
    email: overrides?.email ?? `customer${customerCounter}@test.local`,
    password: overrides?.password ?? 'TestPass1',
    firstName: overrides?.firstName ?? 'Test',
    lastName: overrides?.lastName ?? `User${customerCounter}`,
  };

  const { body, headers } = await gql(app).send(REGISTER_CUSTOMER, { input });
  const result = extractData<{
    __typename: string;
    customer: { id: string };
    accessToken: string;
  }>(body, 'registerCustomer');

  const cookie = extractCookie(headers, 'refresh_token');

  return {
    accessToken: result.accessToken,
    customerId: result.customer.id,
    refreshCookie: cookie ? getCookieValue(cookie) : '',
  };
}

export async function loginCustomer(
  app: INestApplication,
  overrides?: { email?: string; password?: string },
): Promise<CustomerAuthResult> {
  const input = {
    email: overrides?.email ?? `customer1@test.local`,
    password: overrides?.password ?? 'TestPass1',
  };

  const { body, headers } = await gql(app).send(LOGIN_CUSTOMER, { input });
  const result = extractData<{
    __typename: string;
    customer: { id: string };
    accessToken: string;
  }>(body, 'loginCustomer');

  const cookie = extractCookie(headers, 'refresh_token');

  return {
    accessToken: result.accessToken,
    customerId: result.customer.id,
    refreshCookie: cookie ? getCookieValue(cookie) : '',
  };
}

export async function loginAdmin(app: INestApplication): Promise<AdminAuthResult> {
  const input = {
    email: 'admin@efluxcom.local',
    password: 'AdminPassword1',
  };

  const { body, headers } = await gql(app).send(ADMIN_LOGIN, { input });
  const result = extractData<{
    __typename: string;
    admin: { id: string };
    accessToken: string;
  }>(body, 'adminLogin');

  const cookie = extractCookie(headers, 'admin_refresh_token');

  return {
    accessToken: result.accessToken,
    adminId: result.admin.id,
    refreshCookie: cookie ? getCookieValue(cookie) : '',
  };
}
