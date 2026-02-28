import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData } from '../helpers/gql.helper.js';
import {
  UPDATE_SETTING,
  PUBLIC_SETTINGS,
  ALL_SETTINGS,
  SETTINGS_BY_GROUP,
  DELETE_SETTING,
  CREATE_CONTENT_PAGE,
  CONTENT_PAGES,
  UPDATE_CONTENT_PAGE,
  PUBLISH_CONTENT_PAGE,
  CONTENT_PAGE_BY_SLUG,
} from '../helpers/graphql/settings.queries.js';

describe('Settings Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;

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

  // ── Store Settings ─────────────────────────────────────

  it('should update a setting', async () => {
    const { body } = await gql(app).send(
      UPDATE_SETTING,
      {
        input: {
          key: 'store.name',
          value: 'EFlux Store',
          group: 'general',
          isPublic: true,
        },
      },
      { token: adminToken },
    );

    const setting = extractData<{
      key: string;
      value: unknown;
      group: string;
      isPublic: boolean;
    }>(body, 'updateSetting');

    expect(setting.key).toBe('store.name');
    expect(setting.value).toBe('EFlux Store');
    expect(setting.isPublic).toBe(true);
  });

  it('should query public settings', async () => {
    const { body } = await gql(app).send(PUBLIC_SETTINGS);

    const settings = extractData<{ key: string; isPublic: boolean }[]>(body, 'publicSettings');
    expect(settings.length).toBeGreaterThanOrEqual(1);
    expect(settings.every((s) => s.isPublic)).toBe(true);
  });

  it('should query all settings (admin)', async () => {
    // Add a private setting first
    await gql(app).send(
      UPDATE_SETTING,
      { input: { key: 'internal.api_key', value: 'secret123', group: 'internal', isPublic: false } },
      { token: adminToken },
    );

    const { body } = await gql(app).send(ALL_SETTINGS, { limit: 100 }, { token: adminToken });

    const settings = extractData<{ key: string }[]>(body, 'allSettings');
    expect(settings.length).toBeGreaterThanOrEqual(2);
  });

  it('should query settings by group', async () => {
    const { body } = await gql(app).send(
      SETTINGS_BY_GROUP,
      { group: 'general' },
      { token: adminToken },
    );

    const settings = extractData<{ key: string; group: string }[]>(body, 'settingsByGroup');
    expect(settings.length).toBeGreaterThanOrEqual(1);
    expect(settings.every((s) => s.group === 'general')).toBe(true);
  });

  it('should delete a setting', async () => {
    const { body } = await gql(app).send(
      DELETE_SETTING,
      { key: 'internal.api_key' },
      { token: adminToken },
    );

    const result = extractData<boolean>(body, 'deleteSetting');
    expect(result).toBe(true);
  });

  // ── Content Pages ──────────────────────────────────────

  let contentPageId: string;

  it('should create a content page', async () => {
    const { body } = await gql(app).send(
      CREATE_CONTENT_PAGE,
      {
        input: {
          slug: 'about-us',
          title: 'About Us',
          body: '<h1>About EFlux</h1><p>We sell things.</p>',
          status: 'DRAFT',
          seoTitle: 'About EFlux Store',
          seoDescription: 'Learn about EFlux',
        },
      },
      { token: adminToken },
    );

    const page = extractData<{
      id: string;
      slug: string;
      title: string;
      status: string;
    }>(body, 'createContentPage');

    expect(page.slug).toBe('about-us');
    expect(page.title).toBe('About Us');
    expect(page.status).toBe('DRAFT');
    contentPageId = page.id;
  });

  it('should query content pages (admin)', async () => {
    const { body } = await gql(app).send(
      CONTENT_PAGES,
      { page: 1, limit: 10 },
      { token: adminToken },
    );

    const result = extractData<{
      pages: { id: string; title: string }[];
      pageInfo: { total: number };
    }>(body, 'contentPages');

    expect(result.pages.length).toBeGreaterThanOrEqual(1);
    expect(result.pageInfo.total).toBeGreaterThanOrEqual(1);
  });

  it('should update a content page', async () => {
    const { body } = await gql(app).send(
      UPDATE_CONTENT_PAGE,
      { id: contentPageId, input: { title: 'About Us Updated', body: '<h1>Updated</h1>' } },
      { token: adminToken },
    );

    const page = extractData<{ id: string; title: string }>(body, 'updateContentPage');
    expect(page.title).toBe('About Us Updated');
  });

  it('should publish a content page', async () => {
    const { body } = await gql(app).send(
      PUBLISH_CONTENT_PAGE,
      { id: contentPageId },
      { token: adminToken },
    );

    const page = extractData<{ id: string; status: string }>(body, 'publishContentPage');
    expect(page.status).toBe('PUBLISHED');
  });

  it('should query content page by slug (public)', async () => {
    const { body } = await gql(app).send(CONTENT_PAGE_BY_SLUG, { slug: 'about-us' });

    const page = extractData<{
      slug: string;
      title: string;
      status: string;
    }>(body, 'contentPage');

    expect(page.slug).toBe('about-us');
    expect(page.title).toBe('About Us Updated');
    expect(page.status).toBe('PUBLISHED');
  });
});
