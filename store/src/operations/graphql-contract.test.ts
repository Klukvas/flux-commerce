import { buildSchema, validate, type DocumentNode } from 'graphql';
import { readFileSync } from 'fs';
import path from 'path';

import * as authOps from './auth';
import * as cartOps from './cart';
import * as categoriesOps from './categories';
import * as checkoutOps from './checkout';
import * as collectionsOps from './collections';
import * as contentOps from './content';
import * as attributesOps from './attributes';
import * as ordersOps from './orders';
import * as productsOps from './products';
import * as returnsOps from './returns';
import * as searchOps from './search';

const schemaSDL = readFileSync(
  path.resolve(__dirname, '../../../admin/schema.graphql'),
  'utf-8',
);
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
  cart: cartOps,
  categories: categoriesOps,
  checkout: checkoutOps,
  collections: collectionsOps,
  content: contentOps,
  attributes: attributesOps,
  orders: ordersOps,
  products: productsOps,
  returns: returnsOps,
  search: searchOps,
};

describe('GraphQL Contract Tests (store)', () => {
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
          expect(
            errors,
            `${name} has schema validation errors:\n${messages}`,
          ).toHaveLength(0);
        });
      }
    });
  }
});
