import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';

// Infrastructure
import { AppConfigModule } from './common/config/index.js';
import { AppConfigService } from './common/config/config.service.js';
import { PrismaModule } from './common/database/index.js';
import { RedisModule } from './common/redis/index.js';
import { AppGraphQLModule } from './common/graphql/index.js';
import { QueueModule } from './common/queue/index.js';
import { SearchModule } from './common/search/index.js';
import { StorageModule } from './common/storage/index.js';
import { AppLoggerModule } from './common/logger/index.js';
import { HealthModule } from './common/health/index.js';
import { RequestIdMiddleware } from './common/logger/request-id.middleware.js';
import { AuthGuard } from './common/guards/auth.guard.js';
import { SalesChannelGuard } from './common/guards/sales-channel.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { GqlThrottlerGuard } from './common/guards/gql-throttler.guard.js';
import { GraphQLExceptionFilter } from './common/errors/graphql-exception.filter.js';

// Domain modules
import { AuthModule } from './modules/auth/index.js';
import { CatalogModule } from './modules/catalog/index.js';
import { AttributesModule } from './modules/attributes/index.js';
import { CustomerProfileModule } from './modules/customer-profile/index.js';
import { PricingModule } from './modules/pricing/index.js';
import { InventoryModule } from './modules/inventory/index.js';
import { CartModule } from './modules/cart/index.js';
import { CheckoutModule } from './modules/checkout/index.js';
import { OrdersModule } from './modules/orders/index.js';
import { PaymentsModule } from './modules/payments/index.js';
import { ShippingModule } from './modules/shipping/index.js';
import { ReturnsModule } from './modules/returns/index.js';
import { EventsModule } from './modules/events/index.js';
import { NotificationsModule } from './modules/notifications/index.js';
import { SearchIndexingModule } from './modules/search-indexing/index.js';
import { SettingsModule } from './modules/settings/index.js';
import { SalesChannelModule } from './modules/sales-channel/index.js';

@Module({
  imports: [
    // Infrastructure
    AppConfigModule,
    AppLoggerModule,
    PrismaModule,
    RedisModule,
    AppGraphQLModule,
    QueueModule,
    SearchModule,
    StorageModule,
    HealthModule,

    EventEmitterModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        throttlers: [
          {
            ttl: config.get('THROTTLE_TTL') * 1000,
            limit: config.get('THROTTLE_LIMIT'),
          },
        ],
      }),
    }),

    // Domain
    AuthModule,
    CatalogModule,
    AttributesModule,
    CustomerProfileModule,
    PricingModule,
    InventoryModule,
    CartModule,
    CheckoutModule,
    OrdersModule,
    PaymentsModule,
    ShippingModule,
    ReturnsModule,
    EventsModule,
    NotificationsModule,
    SearchIndexingModule,
    SettingsModule,
    SalesChannelModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: SalesChannelGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: GqlThrottlerGuard },
    { provide: APP_FILTER, useClass: GraphQLExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
