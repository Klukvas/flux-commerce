<!-- Generated: 2026-03-01 | Files scanned: 300+ | Token estimate: ~2500 -->

# EFluxCom Codebase Map

## Architecture

```
                    ┌─────────────┐
                    │  Admin Panel │  Next.js (admin/)
                    │  (SPA/SSR)  │
                    └──────┬──────┘
                           │ GraphQL
┌──────────┐       ┌──────┴──────┐       ┌───────────┐
│ Storefront│──────►│   NestJS    │◄─────►│ PostgreSQL│
│  Clients  │ GQL  │  (src/)     │Prisma │  (primary) │
└──────────┘       └──┬──┬──┬────┘       └───────────┘
                      │  │  │
              ┌───────┘  │  └───────┐
              ▼          ▼          ▼
         ┌────────┐ ┌────────┐ ┌──────────┐
         │ Redis  │ │BullMQ  │ │Meilisearch│
         │(cache/ │ │(queues)│ │(search)   │
         │session)│ └────────┘ └──────────┘
         └────────┘
   ┌──────────┼──────────┐
   ▼          ▼          ▼
┌──────┐ ┌────────┐ ┌──────┐
│Stripe│ │Monobank│ │AWS S3│
└──────┘ └────────┘ └──────┘
```

## Module Dependency Graph

```
auth ───────────────────────────► common (guards, decorators, config)
catalog ──► attributes
pricing ──► catalog
inventory ──► catalog
cart ──► catalog, pricing, inventory
checkout ──► cart, shipping, payments
orders ──► checkout (via events)
payments ──► events (outbox)
shipping, settings, events ──► (standalone)
search-indexing ──► catalog (listener)
notifications ──► events (listener)
customer-profile ──► auth
```

## Request Flow

```
Client → Apollo Server → AuthGuard → RolesGuard → ThrottlerGuard
  → Resolver → Service → PrismaService → PostgreSQL
  → (optional) EventOutbox → BullMQ → Processors
```

## Key Patterns

- **GraphQL code-first** (Apollo Server 5, decorators generate schema)
- **Provider Registry** for payments (Stripe + Monobank via adapter pattern)
- **Event Outbox** for reliable async processing (transactional outbox)
- **Multi-step checkout** state machine (email → address → shipping → finalize)
- **Zod validation** at input boundaries via custom pipe
- **Composite DB indexes** matching query patterns in payment/order services

---

## Backend (src/)

### Entry Points

| File | Purpose |
|------|---------|
| `src/main.ts` | HTTP server: NestFactory + Apollo + helmet/CORS/cookies |
| `src/worker.ts` | Background jobs: BullMQ processors + event listeners |
| `src/app.module.ts` | Root module: wires 15 domain modules + infra |

### Common Infrastructure (src/common/)

| Path | Purpose |
|------|---------|
| `config/config.service.ts` | AppConfigService — Zod-validated env vars |
| `database/prisma.service.ts` | PrismaService — DB client with health check |
| `redis/redis.service.ts` | RedisService — ioredis wrapper |
| `graphql/graphql.module.ts` | Apollo config, scalars, complexity/depth limits |
| `guards/auth.guard.ts` | JWT authentication (customer + admin) |
| `guards/roles.guard.ts` | Role-based access control |
| `guards/gql-throttler.guard.ts` | Rate limiting per resolver |
| `pipes/zod-validation.pipe.ts` | Zod schema → GraphQL input validation |
| `errors/*.error.ts` | Domain errors: Payment, Checkout, Order, Stock, etc. |
| `queue/queue.module.ts` | BullMQ setup (Redis-backed job queues) |
| `search/search.service.ts` | Meilisearch client |
| `storage/storage.service.ts` | AWS S3 file uploads |

### Domain Modules (src/modules/) — 15 modules

#### auth — Authentication & Authorization
```
Resolvers: customer-auth.resolver, admin-auth.resolver
Services:  customer-auth, admin-auth, token, password, guest-session
Models:    Customer, AdminUser, Role, Permission
Flow:      register/login → TokenService.sign → JWT → AuthGuard.verify
```

#### catalog — Products, Categories, Collections, Media
```
Resolvers: products, categories, collections, media, variants
Services:  products, categories, collections, media, variants
Models:    Product, ProductVariant, Category, Collection, MediaAsset
Queries:   products(filter, sort, pagination), product(slug/id)
Mutations: createProduct → updateProduct → publishProduct → archiveProduct
```

#### attributes — Product Attribute Definitions
```
Resolver:  attribute-definitions
Services:  attribute-definitions, attribute-validation
Models:    AttributeDefinition, AttributeOption
```

#### pricing — Discounts, Coupons, Tax, Currencies
```
Resolver:  pricing (unified)
Services:  discounts, coupons, currencies, price-lists, tax, variant-prices
Models:    Discount, Coupon, Currency, PriceList, TaxCategory/Zone/Rate
```

#### inventory — Warehouses, Stock, Reservations
```
Resolver:  inventory
Services:  inventory, warehouses, reservation-cleanup.processor
Models:    Warehouse, InventoryItem, StockLevel, Reservation, Movement
Flow:      adjustStock → StockLevel update → InventoryMovement log
```

#### cart — Shopping Cart
```
Resolver:  cart
Services:  cart, cart-cache (Redis), cart-cleanup.processor
Models:    Cart, CartItem
Flow:      createCart → addItem → updateQuantity → applyCoupon
```

#### checkout — Multi-step Checkout
```
Resolver:  checkout
Services:  checkout, checkout-cleanup.processor
Models:    Checkout, CheckoutStepState
Flow:      createCheckout → setEmail → setAddress → selectShipping → finalize
State:     PENDING → IN_PROGRESS → COMPLETED / EXPIRED
```

#### orders — Order Management
```
Resolver:  orders
Services:  orders, order-number
Models:    Order, OrderItem, OrderAddressSnapshot, OrderStatusHistory
Created:   via checkout.finalize → orders.create (transactional)
```

#### payments — Multi-Provider Payments (Stripe + Monobank)
```
Resolver:    payments
Controllers: stripe-webhook (POST /webhooks/stripe), monobank-webhook (POST /webhooks/monobank)
Services:    payments, idempotency, webhook-processor
Adapters:    stripe.adapter, monobank.adapter, provider-registry
Models:      PaymentIntent, PaymentTransaction, Refund, PaymentWebhookLog
Flow:        createIntent(provider) → registry.get(provider) → adapter.createPaymentIntent
Webhook:     rawBody → adapter.verifySignature → Redis dedup → DB dedup → handleWebhookEvent
Events:      payment.succeeded → outbox → order status update
```

#### shipping — Zones, Methods, Fulfillment
```
Resolver:  shipping
Services:  shipping-zones, shipping-methods, shipping-rates, fulfillments
Models:    ShippingZone, ShippingMethod, ShippingRate, Fulfillment
```

#### customer-profile — Customer Data
```
Resolver:  customer-profile
Services:  customer-profile, customer-addresses, customer-preferences
Models:    CustomerAddress, CustomerPreference
```

#### events — Event Outbox & Webhooks
```
Resolvers:  event-logs, webhooks
Services:   event-log, event-outbox, webhook-subscription, webhook-delivery
Processors: outbox.processor, webhook-delivery.processor
Models:     EventOutbox, EventLog, WebhookSubscription, WebhookDelivery
Pattern:    Service → outbox.create(tx, event) → processor polls → fan-out
```

#### notifications — Email & Notifications
```
Resolver:   notifications
Services:   notification, template-renderer
Processors: email.processor, notification-event.listener
Models:     NotificationTemplate, NotificationMessage, NotificationLog
```

#### search-indexing — Meilisearch Integration
```
Resolver:   search
Services:   search-indexing, search-query
Processors: search-indexing.processor, search-event.listener
Models:     SearchDocument, IndexJob
Flow:       product.updated event → listener → indexing queue → Meilisearch sync
```

#### settings — Store Configuration
```
Resolvers: settings, content-pages
Services:  settings, content-pages
Models:    StoreSettings, ContentPage
```

---

## Frontend (admin/)

### Page Tree

```
admin/src/app/[locale]/
├── (auth)/login/                  # Login form
├── (dashboard)/
│   ├── dashboard/                 # Overview metrics
│   ├── products/                  # CRUD + [id] edit + new
│   ├── categories/                # Category tree
│   ├── collections/               # Collection management
│   ├── attributes/                # Attribute definitions
│   ├── pricing/
│   │   ├── coupons/               # Coupon management
│   │   ├── discounts/             # Discount rules
│   │   ├── currencies/            # Currency config
│   │   ├── price-lists/           # Price list management
│   │   └── tax/                   # Tax zones/rates
│   ├── inventory/                 # Stock levels + warehouses
│   ├── orders/                    # Order list + detail
│   ├── shipping/                  # Zones, methods, fulfillments
│   ├── payments/                  # Payment intents + refunds
│   ├── notifications/             # Notification logs
│   ├── event-logs/                # Event audit trail
│   ├── content/pages/             # CMS pages
│   ├── settings/                  # Store settings
│   ├── webhooks/                  # Webhook subscriptions
│   └── howto/                     # Help documentation
```

### Key Libraries

| Path | Purpose |
|------|---------|
| `lib/auth/auth-store.ts` | JWT token management (localStorage) |
| `lib/auth/auth-provider.tsx` | React context for auth state |
| `lib/auth/protected-route.tsx` | Route guard component |
| `lib/graphql/client.ts` | urql GraphQL client setup |
| `lib/graphql/auth-exchange.ts` | JWT auto-attach + refresh exchange |
| `lib/i18n/config.ts` | next-intl (en, ru, uk locales) |
| `components/ui/*` | Shadcn UI component library |
| `components/layout/*` | App sidebar, header, breadcrumbs |
| `components/shared/data-table/` | Reusable data table with sorting/filtering |

---

## Data Layer

### Database: PostgreSQL via Prisma (75+ models)

```
prisma/schema.prisma (1486 lines)

Auth:       Customer, AdminUser, Role, Permission, Session, PasswordResetToken
Catalog:    Product, ProductVariant, VariantPrice, Category, Collection, MediaAsset
            OptionDefinition, OptionValue, VariantOptionValue
Attributes: AttributeDefinition, AttributeOption, Product/VariantAttributeValue
Pricing:    Currency, PriceList, TaxCategory, TaxZone, TaxRate, Discount, Coupon
Inventory:  Warehouse, InventoryItem, StockLevel, InventoryReservation, InventoryMovement
Cart:       Cart, CartItem, CartCoupon
Checkout:   Checkout, CheckoutStepState
Orders:     Order, OrderItem, OrderAddressSnapshot, OrderStatusHistory
Payments:   PaymentProviderConfig, PaymentIntent, PaymentTransaction, Refund,
            PaymentWebhookLog, IdempotencyKey
Shipping:   ShippingZone, ShippingMethod, ShippingRate, Fulfillment, FulfillmentItem
Events:     EventOutbox, EventLog, WebhookSubscription, WebhookDelivery
Notify:     NotificationTemplate, NotificationMessage, NotificationLog
Search:     SearchDocument, IndexJob
Settings:   StoreSettings, ContentPage
Other:      AddressSnapshot, CustomerAddress, CustomerPreference
```

### Key Indexes (performance-tuned)

```
PaymentIntent:      @@unique([provider, externalId]), @@index([orderId, status, createdAt])
PaymentTransaction: @@index([paymentIntentId, type, status])
PaymentWebhookLog:  @@unique([provider, providerEventId])
Refund:             @@index([orderId, status])
```

### Caching (Redis)

```
Session tokens      → Redis (TTL-based)
Cart snapshots      → Redis (cart-cache.service)
Webhook dedup       → Redis SET NX (86400s TTL) → DB unique constraint fallback
Monobank pubkey     → Redis (monobank:pubkey, 3600s TTL, request coalescing)
Rate limiting       → Redis (ThrottlerModule)
Job queues          → Redis (BullMQ)
```

---

## Dependencies & External Services

| Service | Usage | Config |
|---------|-------|--------|
| PostgreSQL | Primary data store | `DATABASE_URL` |
| Redis | Cache, sessions, queues, rate limiting | `REDIS_URL` |
| Meilisearch | Full-text product search | `MEILI_HOST`, `MEILI_API_KEY` |
| AWS S3 | Media file storage | `AWS_*` env vars |
| Stripe | Payment provider #1 | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| Monobank | Payment provider #2 (Ukraine) | `MONOBANK_TOKEN`, `MONOBANK_REDIRECT_URL` |
| SMTP | Email delivery | `SMTP_*` env vars |

---

## Testing

```
test/jest.config.ts           → Unit tests (SWC transform, 152 suites, 1735 tests)
test/jest.e2e.config.ts       → E2E tests (15+ specs, test DB)
test/jest.integration.config.ts → Integration tests

test/e2e/                     → E2E specs: auth, catalog, cart, purchase-flow, pricing, etc.
test/helpers/                 → gql.helper, seed.helper, mock-payment-adapter
test/setup/                   → test-app factory, test-database management
```
