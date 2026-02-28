import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_WEBHOOK_SUBSCRIPTION,
  WEBHOOK_SUBSCRIPTIONS,
  WEBHOOK_SUBSCRIPTION,
  UPDATE_WEBHOOK_SUBSCRIPTION,
  ROTATE_WEBHOOK_SECRET,
  EVENT_LOGS,
  WEBHOOK_DELIVERIES,
  DELETE_WEBHOOK_SUBSCRIPTION,
} from '../helpers/graphql/events.queries.js';

describe('Events Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let subscriptionId: string;
  let originalSecret: string;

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

  it('should create webhook subscription and return secret', async () => {
    const { body } = await gql(app).send(
      CREATE_WEBHOOK_SUBSCRIPTION,
      {
        input: {
          url: 'https://hooks.example.com/eflux',
          eventTypes: ['order.created', 'order.paid'],
          description: 'Order notifications',
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      subscription: { id: string; url: string; eventTypes: string[]; isActive: boolean };
      secret: string;
    }>(body, 'createWebhookSubscription');

    expect(result.subscription.url).toBe('https://hooks.example.com/eflux');
    expect(result.subscription.eventTypes).toEqual(['order.created', 'order.paid']);
    expect(result.subscription.isActive).toBe(true);
    expect(result.secret).toBeDefined();
    expect(result.secret.length).toBeGreaterThan(0);

    subscriptionId = result.subscription.id;
    originalSecret = result.secret;
  });

  it('should query webhook subscriptions', async () => {
    const { body } = await gql(app).send(WEBHOOK_SUBSCRIPTIONS, {}, { token: adminToken });

    const subs = extractData<{ id: string; url: string }[]>(body, 'webhookSubscriptions');
    expect(subs.length).toBeGreaterThanOrEqual(1);
    expect(subs.some((s) => s.id === subscriptionId)).toBe(true);
  });

  it('should query single subscription', async () => {
    const { body } = await gql(app).send(
      WEBHOOK_SUBSCRIPTION,
      { id: subscriptionId },
      { token: adminToken },
    );

    const sub = extractData<{
      id: string;
      url: string;
      eventTypes: string[];
      description: string;
    }>(body, 'webhookSubscription');

    expect(sub.id).toBe(subscriptionId);
    expect(sub.description).toBe('Order notifications');
  });

  it('should update a subscription', async () => {
    const { body } = await gql(app).send(
      UPDATE_WEBHOOK_SUBSCRIPTION,
      {
        input: {
          id: subscriptionId,
          description: 'Updated order notifications',
          eventTypes: ['order.created', 'order.paid', 'order.fulfilled'],
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      subscription: { id: string; description: string; eventTypes: string[] };
    }>(body, 'updateWebhookSubscription');

    expect(result.subscription.description).toBe('Updated order notifications');
    expect(result.subscription.eventTypes).toContain('order.fulfilled');
  });

  it('should rotate secret and return new secret', async () => {
    const { body } = await gql(app).send(
      ROTATE_WEBHOOK_SECRET,
      { id: subscriptionId },
      { token: adminToken },
    );

    const result = expectSuccess<{
      subscription: { id: string };
      secret: string;
    }>(body, 'rotateWebhookSecret');

    expect(result.secret).toBeDefined();
    expect(result.secret).not.toBe(originalSecret);
  });

  it('should query event logs', async () => {
    const { body } = await gql(app).send(
      EVENT_LOGS,
      { first: 10 },
      { token: adminToken },
    );

    const result = extractData<{
      edges: { node: { id: string; eventType: string } }[];
      totalCount: number;
    }>(body, 'eventLogs');

    // Event logs may be empty if no events have been triggered
    expect(result).toBeDefined();
    expect(result.totalCount).toBeGreaterThanOrEqual(0);
  });

  it('should query webhook deliveries', async () => {
    const { body } = await gql(app).send(
      WEBHOOK_DELIVERIES,
      { subscriptionId },
      { token: adminToken },
    );

    const deliveries = extractData<{ id: string }[]>(body, 'webhookDeliveries');
    // May be empty if no webhooks have been delivered
    expect(Array.isArray(deliveries)).toBe(true);
  });

  it('should delete a subscription', async () => {
    const { body } = await gql(app).send(
      DELETE_WEBHOOK_SUBSCRIPTION,
      { id: subscriptionId },
      { token: adminToken },
    );

    const result = expectSuccess<{ success: boolean }>(body, 'deleteWebhookSubscription');
    expect(result.success).toBe(true);

    // Verify it's gone
    const { body: verifyBody } = await gql(app).send(
      WEBHOOK_SUBSCRIPTION,
      { id: subscriptionId },
      { token: adminToken },
    );
    const sub = extractData<unknown>(verifyBody, 'webhookSubscription');
    expect(sub).toBeNull();
  });
});
