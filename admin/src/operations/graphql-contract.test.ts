import { buildSchema, validate, type DocumentNode } from 'graphql';
import { readFileSync } from 'fs';
import path from 'path';

import * as authOps from './auth';
import * as categoriesOps from './categories';
import * as collectionsOps from './collections';
import * as productsOps from './products';
import * as attributesOps from './attributes';
import * as inventoryOps from './inventory';
import * as pricingOps from './pricing';
import * as ordersOps from './orders';
import * as paymentsOps from './payments';
import * as shippingOps from './shipping';
import * as returnsOps from './returns';
import * as settingsOps from './settings';
import * as webhooksOps from './webhooks';
import * as eventLogsOps from './event-logs';
import * as notificationsOps from './notifications';
import * as contentPagesOps from './content-pages';
import * as dashboardOps from './dashboard';

const schemaSDL = readFileSync(path.resolve(__dirname, '../../schema.graphql'), 'utf-8');
const schema = buildSchema(schemaSDL);

function extractOperations(
  mod: Record<string, unknown>,
): Array<{ name: string; document: DocumentNode }> {
  return Object.entries(mod)
    .filter(
      ([, value]) =>
        value != null &&
        typeof value === 'object' &&
        'kind' in (value as Record<string, unknown>) &&
        (value as Record<string, unknown>).kind === 'Document',
    )
    .map(([name, value]) => ({ name, document: value as DocumentNode }));
}

const modules: Record<string, Record<string, unknown>> = {
  auth: authOps,
  categories: categoriesOps,
  collections: collectionsOps,
  products: productsOps,
  attributes: attributesOps,
  inventory: inventoryOps,
  pricing: pricingOps,
  orders: ordersOps,
  payments: paymentsOps,
  shipping: shippingOps,
  returns: returnsOps,
  settings: settingsOps,
  webhooks: webhooksOps,
  'event-logs': eventLogsOps,
  notifications: notificationsOps,
  'content-pages': contentPagesOps,
  dashboard: dashboardOps,
};

describe('GraphQL Contract Tests', () => {
  it('schema.graphql should be parseable', () => {
    expect(schema).toBeDefined();
    expect(schema.getQueryType()).toBeDefined();
    expect(schema.getMutationType()).toBeDefined();
  });

  for (const [moduleName, mod] of Object.entries(modules)) {
    const operations = extractOperations(mod);

    describe(moduleName, () => {
      it('should export at least one GraphQL operation', () => {
        expect(operations.length).toBeGreaterThan(0);
      });

      for (const { name, document } of operations) {
        it(`${name} is valid against the schema`, () => {
          const errors = validate(schema, document);
          const messages = errors.map((e) => `  - ${e.message}`).join('\n');
          expect(errors, `${name} has schema validation errors:\n${messages}`).toHaveLength(0);
        });
      }
    });
  }
});
