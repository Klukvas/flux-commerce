import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_CATEGORY,
  CATEGORIES,
  UPDATE_CATEGORY,
  CATEGORY_BY_SLUG,
  DELETE_CATEGORY,
  CREATE_PRODUCT,
  UPDATE_PRODUCT,
  PUBLISH_PRODUCT,
  ARCHIVE_PRODUCT,
  DELETE_PRODUCT,
  PRODUCTS,
  PRODUCT_BY_SLUG,
  PRODUCT_BY_ID,
  CREATE_VARIANT,
  UPDATE_VARIANT,
  DELETE_VARIANT,
  CREATE_COLLECTION,
  UPDATE_COLLECTION,
  DELETE_COLLECTION,
  COLLECTIONS,
  COLLECTION_BY_SLUG,
} from '../helpers/graphql/catalog.queries.js';

describe('Catalog Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;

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

  // ── Categories ─────────────────────────────────────────
  let categoryId: string;
  let categorySlug: string;

  it('should create a category', async () => {
    const { body } = await gql(app).send(
      CREATE_CATEGORY,
      { input: { name: 'Electronics', description: 'Electronic devices' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      category: { id: string; name: string; slug: string };
    }>(body, 'createCategory');

    expect(result.category.name).toBe('Electronics');
    expect(result.category.slug).toBeDefined();
    categoryId = result.category.id;
    categorySlug = result.category.slug;
  });

  it('should query categories (public)', async () => {
    const { body } = await gql(app).send(CATEGORIES);

    const categories = extractData<{ id: string; name: string }[]>(body, 'categories');
    expect(categories).toHaveLength(1);
    expect(categories[0].name).toBe('Electronics');
  });

  it('should query a category by slug (public)', async () => {
    const { body } = await gql(app).send(CATEGORY_BY_SLUG, { slug: categorySlug });

    const category = extractData<{ id: string; name: string; slug: string }>(body, 'category');
    expect(category.id).toBe(categoryId);
    expect(category.slug).toBe(categorySlug);
  });

  it('should update a category', async () => {
    const { body } = await gql(app).send(
      UPDATE_CATEGORY,
      { id: categoryId, input: { description: 'Updated electronic devices' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      category: { id: string; description: string };
    }>(body, 'updateCategory');

    expect(result.category.description).toBe('Updated electronic devices');
  });

  // ── Products ───────────────────────────────────────────
  let productId: string;
  let productSlug: string;
  let variantId: string;

  it('should create a product (DRAFT)', async () => {
    const { body } = await gql(app).send(
      CREATE_PRODUCT,
      {
        input: {
          name: 'Laptop Pro',
          description: 'High-end laptop',
          categoryIds: [categoryId],
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      product: { id: string; name: string; slug: string; status: string };
    }>(body, 'createProduct');

    expect(result.product.name).toBe('Laptop Pro');
    expect(result.product.status).toBe('DRAFT');
    productId = result.product.id;
    productSlug = result.product.slug;
  });

  it('should create a variant with price', async () => {
    const { body } = await gql(app).send(
      CREATE_VARIANT,
      {
        productId,
        input: {
          sku: 'LAPTOP-PRO-001',
          name: 'Laptop Pro - 16GB',
          prices: [{ currencyCode: 'USD', amount: 129900 }],
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      variant: { id: string; sku: string; name: string };
    }>(body, 'createProductVariant');

    expect(result.variant.sku).toBe('LAPTOP-PRO-001');
    variantId = result.variant.id;
  });

  it('should update a product', async () => {
    const { body } = await gql(app).send(
      UPDATE_PRODUCT,
      { id: productId, input: { description: 'Updated high-end laptop description' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      product: { id: string; description: string };
    }>(body, 'updateProduct');

    expect(result.product.description).toBe('Updated high-end laptop description');
  });

  it('should update a variant', async () => {
    const { body } = await gql(app).send(
      UPDATE_VARIANT,
      { id: variantId, input: { name: 'Laptop Pro - 32GB' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      variant: { id: string; name: string };
    }>(body, 'updateProductVariant');

    expect(result.variant.name).toBe('Laptop Pro - 32GB');
  });

  it('should publish a product', async () => {
    const { body } = await gql(app).send(PUBLISH_PRODUCT, { id: productId }, { token: adminToken });

    const result = expectSuccess<{
      product: { id: string; status: string };
    }>(body, 'publishProduct');

    expect(result.product.status).toBe('ACTIVE');
  });

  it('should query published products (public)', async () => {
    const { body } = await gql(app).send(PRODUCTS, { first: 10 });

    const result = extractData<{
      edges: { node: { id: string; name: string; status: string } }[];
      totalCount: number;
    }>(body, 'products');

    expect(result.totalCount).toBeGreaterThanOrEqual(1);
    const published = result.edges.find((e) => e.node.id === productId);
    expect(published).toBeDefined();
    expect(published!.node.status).toBe('ACTIVE');
  });

  it('should query a product by slug (public)', async () => {
    const { body } = await gql(app).send(PRODUCT_BY_SLUG, { slug: productSlug });

    const product = extractData<{ id: string; name: string; slug: string }>(body, 'product');
    expect(product.id).toBe(productId);
    expect(product.slug).toBe(productSlug);
  });

  it('should query a product by id (public)', async () => {
    const { body } = await gql(app).send(PRODUCT_BY_ID, { id: productId });

    const product = extractData<{ id: string; name: string }>(body, 'product');
    expect(product.id).toBe(productId);
  });

  it('should filter products by category slug', async () => {
    const { body } = await gql(app).send(PRODUCTS, {
      first: 10,
      filter: { categorySlug: categorySlug },
    });

    const result = extractData<{
      edges: { node: { id: string } }[];
      totalCount: number;
    }>(body, 'products');

    expect(result.totalCount).toBeGreaterThanOrEqual(1);
    expect(result.edges.some((e) => e.node.id === productId)).toBe(true);
  });

  it('should archive a product', async () => {
    const { body } = await gql(app).send(ARCHIVE_PRODUCT, { id: productId }, { token: adminToken });

    const result = expectSuccess<{
      product: { id: string; status: string };
    }>(body, 'archiveProduct');

    expect(result.product.status).toBe('ARCHIVED');
  });

  it('should delete a variant', async () => {
    const { body } = await gql(app).send(DELETE_VARIANT, { id: variantId }, { token: adminToken });

    const result = expectSuccess<{ success: boolean }>(body, 'deleteProductVariant');
    expect(result.success).toBe(true);
  });

  it('should delete a product', async () => {
    const { body } = await gql(app).send(DELETE_PRODUCT, { id: productId }, { token: adminToken });

    const result = expectSuccess<{ success: boolean }>(body, 'deleteProduct');
    expect(result.success).toBe(true);
  });

  it('should return null for deleted product by id', async () => {
    const { body } = await gql(app).send(PRODUCT_BY_ID, { id: productId });

    const product = extractData<unknown>(body, 'product');
    expect(product).toBeNull();
  });

  // ── Collections ────────────────────────────────────────
  let collectionId: string;
  let collectionSlug: string;

  it('should create a collection', async () => {
    const { body } = await gql(app).send(
      CREATE_COLLECTION,
      { input: { name: 'Summer Sale', description: 'Summer deals' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      collection: { id: string; name: string; slug: string };
    }>(body, 'createCollection');

    expect(result.collection.name).toBe('Summer Sale');
    collectionId = result.collection.id;
    collectionSlug = result.collection.slug;
  });

  it('should query collections (paginated)', async () => {
    const { body } = await gql(app).send(COLLECTIONS, { first: 10 });

    const result = extractData<{
      edges: { node: { id: string; name: string } }[];
      totalCount: number;
    }>(body, 'collections');

    expect(result.totalCount).toBeGreaterThanOrEqual(1);
    expect(result.edges.some((e) => e.node.id === collectionId)).toBe(true);
  });

  it('should query collection by slug (public)', async () => {
    const { body } = await gql(app).send(COLLECTION_BY_SLUG, { slug: collectionSlug });

    const collection = extractData<{ id: string; name: string; slug: string }>(body, 'collection');
    expect(collection.id).toBe(collectionId);
    expect(collection.slug).toBe(collectionSlug);
  });

  it('should update a collection', async () => {
    const { body } = await gql(app).send(
      UPDATE_COLLECTION,
      { id: collectionId, input: { description: 'Updated summer deals' } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      collection: { id: string; description: string };
    }>(body, 'updateCollection');

    expect(result.collection.description).toBe('Updated summer deals');
  });

  it('should delete a collection', async () => {
    const { body } = await gql(app).send(
      DELETE_COLLECTION,
      { id: collectionId },
      { token: adminToken },
    );

    const result = expectSuccess<{ success: boolean }>(body, 'deleteCollection');
    expect(result.success).toBe(true);
  });

  // ── Category Delete (at end to keep category available for product tests) ───
  it('should delete a category', async () => {
    const { body } = await gql(app).send(
      DELETE_CATEGORY,
      { id: categoryId },
      { token: adminToken },
    );

    const result = expectSuccess<{ success: boolean }>(body, 'deleteCategory');
    expect(result.success).toBe(true);
  });
});
