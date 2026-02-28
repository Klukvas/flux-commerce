import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../.env.test'), override: true });

import { Test, type TestingModule } from '@nestjs/testing';
import { type INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from '../../src/app.module.js';
import { GqlThrottlerGuard } from '../../src/common/guards/gql-throttler.guard.js';
import { PAYMENT_PROVIDER_ADAPTER } from '../../src/modules/payments/adapters/payment-provider.interface.js';
import { MockPaymentAdapter } from '../helpers/mock-payment-adapter.js';

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PAYMENT_PROVIDER_ADAPTER)
    .useClass(MockPaymentAdapter)
    .overrideGuard(GqlThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleFixture.createNestApplication();

  app.use(cookieParser());

  await app.init();
  return app;
}
