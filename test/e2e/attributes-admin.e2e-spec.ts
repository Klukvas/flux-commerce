import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { createTestApp } from '../setup/test-app.js';
import { getTestPrisma, truncateAllTables, cleanupTestDatabase } from '../setup/test-database.js';
import { seedBaseData } from '../helpers/seed.helper.js';
import { loginAdmin } from '../helpers/auth.helper.js';
import { gql, extractData, expectSuccess } from '../helpers/gql.helper.js';
import {
  CREATE_ATTRIBUTE_DEFINITION,
  CREATE_ATTRIBUTE_OPTION,
  ATTRIBUTE_DEFINITIONS,
  ATTRIBUTE_DEFINITION,
  UPDATE_ATTRIBUTE_DEFINITION,
  UPDATE_ATTRIBUTE_OPTION,
  DELETE_ATTRIBUTE_OPTION,
  DELETE_ATTRIBUTE_DEFINITION,
} from '../helpers/graphql/attributes.queries.js';

describe('Attributes Admin E2E', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let adminToken: string;
  let definitionId: string;
  let definitionSlug: string;
  let optionId: string;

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

  it('should create an attribute definition (Color, SELECT)', async () => {
    const { body } = await gql(app).send(
      CREATE_ATTRIBUTE_DEFINITION,
      {
        input: {
          name: 'Color',
          type: 'SELECT',
          isFilterable: true,
          isVisible: true,
          position: 0,
        },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      definition: { id: string; name: string; slug: string; type: string; isFilterable: boolean };
    }>(body, 'createAttributeDefinition');

    expect(result.definition.name).toBe('Color');
    expect(result.definition.type).toBe('SELECT');
    expect(result.definition.isFilterable).toBe(true);
    definitionId = result.definition.id;
    definitionSlug = result.definition.slug;
  });

  it('should create an attribute option (Red)', async () => {
    const { body } = await gql(app).send(
      CREATE_ATTRIBUTE_OPTION,
      {
        definitionId,
        input: { label: 'Red', value: 'red', position: 0 },
      },
      { token: adminToken },
    );

    const result = expectSuccess<{
      option: { id: string; label: string; value: string; position: number };
    }>(body, 'createAttributeOption');

    expect(result.option.label).toBe('Red');
    expect(result.option.value).toBe('red');
    optionId = result.option.id;
  });

  it('should query attribute definitions (public)', async () => {
    const { body } = await gql(app).send(ATTRIBUTE_DEFINITIONS, { page: 1, limit: 10 });

    const result = extractData<{
      definitions: { id: string; name: string; options: { label: string }[] }[];
      pageInfo: { total: number };
    }>(body, 'attributeDefinitions');

    expect(result.definitions.length).toBeGreaterThanOrEqual(1);
    const color = result.definitions.find((d) => d.name === 'Color');
    expect(color).toBeDefined();
    expect(color!.options.length).toBeGreaterThanOrEqual(1);
  });

  it('should query single definition by slug', async () => {
    const { body } = await gql(app).send(ATTRIBUTE_DEFINITION, { slug: definitionSlug });

    const definition = extractData<{
      id: string;
      name: string;
      slug: string;
      type: string;
      options: { id: string; label: string }[];
    }>(body, 'attributeDefinition');

    expect(definition.id).toBe(definitionId);
    expect(definition.slug).toBe(definitionSlug);
    expect(definition.options.length).toBeGreaterThanOrEqual(1);
  });

  it('should update an attribute definition', async () => {
    const { body } = await gql(app).send(
      UPDATE_ATTRIBUTE_DEFINITION,
      { id: definitionId, input: { isFilterable: false, position: 1 } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      definition: { id: string; isFilterable: boolean; position: number };
    }>(body, 'updateAttributeDefinition');

    expect(result.definition.isFilterable).toBe(false);
    expect(result.definition.position).toBe(1);
  });

  it('should update an attribute option', async () => {
    const { body } = await gql(app).send(
      UPDATE_ATTRIBUTE_OPTION,
      { id: optionId, input: { label: 'Crimson Red', position: 1 } },
      { token: adminToken },
    );

    const result = expectSuccess<{
      option: { id: string; label: string; position: number };
    }>(body, 'updateAttributeOption');

    expect(result.option.label).toBe('Crimson Red');
    expect(result.option.position).toBe(1);
  });

  it('should delete an attribute option', async () => {
    const { body } = await gql(app).send(
      DELETE_ATTRIBUTE_OPTION,
      { id: optionId },
      { token: adminToken },
    );

    const result = expectSuccess<{ success: boolean }>(body, 'deleteAttributeOption');
    expect(result.success).toBe(true);
  });

  it('should delete an attribute definition', async () => {
    const { body } = await gql(app).send(
      DELETE_ATTRIBUTE_DEFINITION,
      { id: definitionId },
      { token: adminToken },
    );

    const result = expectSuccess<{ success: boolean }>(body, 'deleteAttributeDefinition');
    expect(result.success).toBe(true);

    // Verify it's gone
    const { body: verifyBody } = await gql(app).send(ATTRIBUTE_DEFINITION, { id: definitionId });
    const def = extractData<unknown>(verifyBody, 'attributeDefinition');
    expect(def).toBeNull();
  });
});
