import { Test, type TestingModule } from '@nestjs/testing';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import {
  printSchema,
  lexicographicSortSchema,
  isUnionType,
  isEnumType,
  isObjectType,
  isIntrospectionType,
} from 'graphql';
import type { GraphQLSchema } from 'graphql';
import { AppModule } from '../../app.module.js';
import { AuthGuard } from '../guards/auth.guard.js';
import { GqlThrottlerGuard } from '../guards/gql-throttler.guard.js';
import { RolesGuard } from '../guards/roles.guard.js';
import { SalesChannelGuard } from '../guards/sales-channel.guard.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  PAYMENT_PROVIDER_ADAPTERS,
  PAYMENT_PROVIDER_REGISTRY,
} from '../../modules/payments/adapters/payment-provider.interface.js';
import type {
  PaymentProviderAdapter,
  PaymentProviderRegistry,
} from '../../modules/payments/adapters/payment-provider.interface.js';
import {
  CARRIER_PROVIDER_ADAPTERS,
  CARRIER_PROVIDER_REGISTRY,
} from '../../modules/shipping/adapters/carrier-provider.interface.js';
import type {
  CarrierProviderAdapter,
  CarrierProviderRegistry,
} from '../../modules/shipping/adapters/carrier-provider.interface.js';

// ---------------------------------------------------------------------------
// Lightweight stubs – just enough for the module to compile
// ---------------------------------------------------------------------------

class StubPaymentAdapter implements PaymentProviderAdapter {
  readonly providerName = 'stub';
  createPaymentIntent() {
    return Promise.resolve({ externalId: '', clientSecret: '', status: '' });
  }
  capturePaymentIntent() {
    return Promise.resolve({ externalId: '', status: '', amount: 0 });
  }
  voidPaymentIntent() {
    return Promise.resolve({ externalId: '', status: '' });
  }
  createRefund() {
    return Promise.resolve({ externalId: '', status: '', amount: 0 });
  }
  verifyWebhookSignature() {
    return Promise.resolve({ eventId: '', eventType: '', data: {} });
  }
}

class StubPaymentRegistry implements PaymentProviderRegistry {
  get() {
    return new StubPaymentAdapter();
  }
  has() {
    return false;
  }
}

class StubCarrierAdapter implements CarrierProviderAdapter {
  readonly carrierName = 'stub';
  getRates() {
    return Promise.resolve([]);
  }
  createShipment() {
    return Promise.resolve({ trackingNumber: '', estimatedDeliveryDate: '', cost: 0 });
  }
  trackShipment() {
    return Promise.resolve({ status: '', statusCode: 0 });
  }
  searchCities() {
    return Promise.resolve([]);
  }
  searchWarehouses() {
    return Promise.resolve([]);
  }
}

class StubCarrierRegistry implements CarrierProviderRegistry {
  get() {
    return new StubCarrierAdapter();
  }
  has() {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('GraphQL Schema Snapshot', () => {
  let schema: GraphQLSchema;
  let schemaSDL: string;
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PAYMENT_PROVIDER_ADAPTERS)
      .useValue([new StubPaymentAdapter()])
      .overrideProvider(PAYMENT_PROVIDER_REGISTRY)
      .useValue(new StubPaymentRegistry())
      .overrideProvider(CARRIER_PROVIDER_ADAPTERS)
      .useValue([new StubCarrierAdapter()])
      .overrideProvider(CARRIER_PROVIDER_REGISTRY)
      .useValue(new StubCarrierRegistry())
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(GqlThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SalesChannelGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(PrismaService)
      .useValue({
        $connect: () => Promise.resolve(),
        $disconnect: () => Promise.resolve(),
        $on: () => {},
        onModuleInit: () => Promise.resolve(),
        onModuleDestroy: () => Promise.resolve(),
      })
      .compile();

    await moduleRef.init();

    const host = moduleRef.get(GraphQLSchemaHost);
    schema = host.schema;
    schemaSDL = printSchema(lexicographicSortSchema(schema));
  }, 30_000);

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('full schema SDL matches snapshot', () => {
    expect(schemaSDL).toMatchSnapshot();
  });

  it('contains all expected root Query fields', () => {
    const queryType = schema.getQueryType();
    expect(queryType).toBeDefined();

    const fieldNames = Object.keys(queryType!.getFields());

    const expectedQueries = [
      'products',
      'product',
      'categories',
      'category',
      'collections',
      'collection',
      'cart',
      'order',
      'orders',
      'me',
      'myAddresses',
      'adminOrders',
    ];

    for (const name of expectedQueries) {
      expect(fieldNames).toContain(name);
    }
  });

  it('contains all expected root Mutation fields', () => {
    const mutationType = schema.getMutationType();
    expect(mutationType).toBeDefined();

    const fieldNames = Object.keys(mutationType!.getFields());

    const expectedMutations = [
      'registerCustomer',
      'loginCustomer',
      'adminLogin',
      'createProduct',
      'createCategory',
      'createCart',
      'addToCart',
      'createCheckout',
      'cancelOrder',
      'createReturnRequest',
      'approveReturn',
      'refundPayment',
    ];

    for (const name of expectedMutations) {
      expect(fieldNames).toContain(name);
    }
  });

  it('does not leak internal __-prefixed fields on user types', () => {
    const typeMap = schema.getTypeMap();
    const leakedFields: string[] = [];

    for (const [typeName, type] of Object.entries(typeMap)) {
      if (isIntrospectionType(type)) continue;
      if (!isObjectType(type)) continue;

      for (const fieldName of Object.keys(type.getFields())) {
        if (fieldName.startsWith('__')) {
          leakedFields.push(`${typeName}.${fieldName}`);
        }
      }
    }

    expect(leakedFields).toEqual([]);
  });

  it('union and enum types match snapshot', () => {
    const typeMap = schema.getTypeMap();
    const unionNames: string[] = [];
    const enumNames: string[] = [];

    for (const [name, type] of Object.entries(typeMap)) {
      if (name.startsWith('__')) continue;
      if (isUnionType(type)) unionNames.push(name);
      if (isEnumType(type)) enumNames.push(name);
    }

    unionNames.sort();
    enumNames.sort();

    expect({ unions: unionNames, enums: enumNames }).toMatchSnapshot();
  });
});
