import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { registerCustomer } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  ME,
  UPDATE_MY_PROFILE,
  ADD_ADDRESS,
  MY_ADDRESSES,
  UPDATE_ADDRESS,
  DELETE_ADDRESS,
  UPDATE_MY_PREFERENCES,
} from '../helpers/graphql/customer-profile.queries.js';

describe('Customer Profile E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let token: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = await getTestPrisma();
    await truncateAllTables();
    await seedBaseData(prisma);

    const customer = await registerCustomer(app, {
      email: 'profile@test.local',
      firstName: 'Jane',
      lastName: 'Smith',
    });
    token = customer.accessToken;
  });

  afterAll(async () => {
    await app.close();
    await cleanupTestDatabase();
  });

  let addressId: string;

  it('should query me and return profile data', async () => {
    const { body } = await gql(app).send(ME, {}, { token });

    const me = extractData<{ email: string; firstName: string; lastName: string }>(body, 'me');
    expect(me.email).toBe('profile@test.local');
    expect(me.firstName).toBe('Jane');
    expect(me.lastName).toBe('Smith');
  });

  it('should update profile', async () => {
    const { body } = await gql(app).send(
      UPDATE_MY_PROFILE,
      { input: { firstName: 'Janet', phone: '+12025551234' } },
      { token },
    );

    const result = expectSuccess<{
      profile: { firstName: string; phone: string };
    }>(body, 'updateMyProfile');

    expect(result.profile.firstName).toBe('Janet');
    expect(result.profile.phone).toBe('+12025551234');
  });

  it('should add an address', async () => {
    const { body } = await gql(app).send(
      ADD_ADDRESS,
      {
        input: {
          label: 'Home',
          firstName: 'Janet',
          lastName: 'Smith',
          line1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          countryCode: 'US',
          isDefaultShipping: true,
        },
      },
      { token },
    );

    const result = expectSuccess<{
      address: { id: string; label: string; line1: string; city: string; isDefaultShipping: boolean };
    }>(body, 'addAddress');

    expect(result.address.label).toBe('Home');
    expect(result.address.line1).toBe('123 Main St');
    expect(result.address.isDefaultShipping).toBe(true);
    addressId = result.address.id;
  });

  it('should query myAddresses', async () => {
    const { body } = await gql(app).send(MY_ADDRESSES, {}, { token });

    const addresses = extractData<{ id: string; label: string }[]>(body, 'myAddresses');
    expect(addresses).toHaveLength(1);
    expect(addresses[0].label).toBe('Home');
  });

  it('should update an address', async () => {
    const { body } = await gql(app).send(
      UPDATE_ADDRESS,
      { id: addressId, input: { label: 'Home Updated', line1: '456 Broadway' } },
      { token },
    );

    const result = expectSuccess<{
      address: { id: string; label: string; line1: string };
    }>(body, 'updateAddress');

    expect(result.address.label).toBe('Home Updated');
    expect(result.address.line1).toBe('456 Broadway');
  });

  it('should delete an address', async () => {
    const { body } = await gql(app).send(DELETE_ADDRESS, { id: addressId }, { token });

    const result = expectSuccess<{ success: boolean }>(body, 'deleteAddress');
    expect(result.success).toBe(true);

    // Verify address is gone
    const { body: listBody } = await gql(app).send(MY_ADDRESSES, {}, { token });
    const addresses = extractData<unknown[]>(listBody, 'myAddresses');
    expect(addresses).toHaveLength(0);
  });

  it('should update preferences', async () => {
    const { body } = await gql(app).send(
      UPDATE_MY_PREFERENCES,
      { input: { locale: 'en-US', currencyCode: 'USD', marketingOptIn: true } },
      { token },
    );

    const result = expectSuccess<{
      preferences: { locale: string; currencyCode: string; marketingOptIn: boolean };
    }>(body, 'updateMyPreferences');

    expect(result.preferences.locale).toBe('en-US');
    expect(result.preferences.currencyCode).toBe('USD');
    expect(result.preferences.marketingOptIn).toBe(true);
  });
});
