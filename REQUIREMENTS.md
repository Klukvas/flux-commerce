# **1) What we’re building and why**

We’re building a **single-store headless e-commerce backend** (1 backend = 1 shop): an API-first platform that powers any storefront (web/mobile) without coupling to UI.

### **What we’re building**

- **Store API (public):** catalog, search, cart, checkout, order status.
- **Admin API (private):** manage products, pricing, inventory, orders, shipping, returns/refunds.
- **Integrations layer:** payments/shipping/notifications via **adapters + events + webhooks**.
- **Production-grade core from day 1:** background jobs, retries, audit trail, reliable workflows. Full feature set (payments, shipping, returns, events) delivered incrementally across phases (see MVP Scope & Phasing).

### **Why headless**

- **Frontend freedom:** build/replace storefronts without rewriting backend.
- **Faster iteration:** stable API contracts, independent UI evolution.
- **Clean integrations:** providers plug in via adapters, not hardcoded logic.
- **Operational reliability:** heavy work runs async; API stays fast and predictable.

### **Key requirements**

- **Customers from day 1**
- **Flexible product attributes** (unknown product types)
- **Production-grade architecture targeting full scope** (payments, shipping, returns/refunds, events, retries) — delivered in three phases. Phase 1 = minimum viable purchase flow; Returns & Exchanges deferred to Phase 2.

# **2) Technology stack (v1)**

**Backend**

- **Node.js 20 LTS + TypeScript**
- **NestJS** (modular architecture, DI, guards/validation)
- **GraphQL (Apollo Server)** as primary API (Store + Admin)
- **REST** only for inbound provider webhooks + health checks

**Data & infra**

- **PostgreSQL 16+** (primary database)
- **Prisma** (schema + migrations + type-safe queries)
- **Redis** (cache, sessions/rate-limit, distributed locks)
- **BullMQ** (background jobs: outbox, webhooks delivery, emails, indexing)

**Search & media**

- **Meilisearch** for product search/filtering (adapter boundary for future OpenSearch/ES)
- **S3-compatible storage** for media (AWS S3 / R2 / MinIO in dev)

**Observability & ops**

- **OpenTelemetry** (tracing)
- **Prometheus/Grafana** (metrics) + structured logs (**Pino**)
- **Docker / Docker Compose** for local + production deployment
- **GitHub Actions** for CI (test/lint/typecheck/build/migrations)

## **3) Modules**

### **Auth & Access**

Owns authentication and authorization for both Admin and Customers. Provides registration/login, token/session lifecycle, password reset, and security controls. Enforces RBAC for admin operations and protects sensitive actions across the system.

**Main entities:** AdminUser, Role, Permission, AdminUserRole, Customer, CustomerIdentity, Session/RefreshToken, CustomerConsent

---

### **Customer Profile**

Manages customer profile data used across checkout and support. Stores contact details, saved addresses, and basic preferences. Keeps “live” customer data separate from immutable order snapshots.

**Main entities:** Customer, CustomerAddress, CustomerPreference, CustomerNote

---

### **Catalog**

Owns the product model exposed to storefront and admin. Supports products, variants, categories/collections, media, and publish states (draft/published). Acts as the source of truth for what can be sold and shown.

**Main entities:** Product, ProductVariant, Category, Collection, MediaAsset, ProductMedia, VariantMedia, OptionDefinition, OptionValue, VariantOptionValue

---

### **Attributes (Custom Fields)**

Enables flexible product/variant fields without schema migrations. Defines attribute schemas (types, validation, units) and stores values per product/variant. Powers filtering/sorting and consistent rendering on storefronts.

**Main entities:** AttributeDefinition, AttributeOption, ProductAttributeValue, VariantAttributeValue

---

### **Pricing & Promotions**

Defines how prices, taxes, discounts, and coupons are calculated. Produces a clear price breakdown and ensures pricing snapshots remain consistent for orders. Supports rule-based promotions and future extensions (multi-currency, tiered pricing).

**Main entities:** Currency, PriceList, VariantPrice, TaxCategory, TaxZone, TaxRate, Discount, Coupon, PromotionRule/Condition

---

### **Inventory**

Tracks stock across warehouses and prevents overselling via reservations. Supports TTL-based holds during checkout and safely releases expired reservations. Maintains audit-friendly inventory movements and adjustments.

**Main entities:** Warehouse, InventoryItem, StockLevel, InventoryReservation, InventoryMovement

---

### **Cart**

Stores carts for guests and logged-in customers and keeps line items consistent over time. Calculates totals and a preliminary breakdown (discount/tax/shipping estimate where possible). Serves as the stable input into checkout.

**Main entities:** Cart, CartItem, CartTotals/Breakdown

---

### **Checkout**

Orchestrates the purchase flow: addresses, shipping selection, totals finalization, payment intent creation, and idempotency. Maintains step state and produces the final immutable snapshot used to create an order. Coordinates with inventory reservations and payment adapters.

**Main entities:** Checkout, CheckoutStepState, AddressSnapshot, OrderDraft/Snapshot

---

### **Orders**

The system of record for purchases, status transitions, and financial snapshots. Stores immutable order items, totals, and address snapshots. Provides a timeline/audit trail for operational workflows.

**Main entities:** Order, OrderItem, OrderAddressSnapshot, OrderStatusHistory/Timeline

---

### **Payments**

Integrates with payment providers through adapters and processes provider webhooks safely. Manages payment intents, captures/voids, transactions, and refunds with strong idempotency. Ensures order payment status stays consistent under retries and failures.

**Main entities:** PaymentProviderConfig, PaymentIntent, PaymentTransaction, Refund, RefundAllocation

---

### **Shipping & Fulfillment**

Owns shipping methods/rates/zones and the fulfillment lifecycle. Creates fulfillments and shipments, stores tracking details, and supports partial shipments. Provides an adapter boundary for carrier integrations (labels, tracking updates).

**Main entities:** ShippingMethod, ShippingZone, ShippingRate, Fulfillment, FulfillmentItem, Shipment, Package, TrackingEvent

---

### **Returns & Exchanges**

Manages RMAs, return shipping, restocking, exchanges, and refund coordination. Supports partial returns and clear status progression for customer support and warehouse operations. Integrates with inventory movements and payment refunds.

**Main entities:** ReturnRequest (RMA), ReturnItem, ReturnShipment, Restock, Exchange

---

### **Events & Webhooks**

Provides reliable event emission via outbox and delivers webhooks with retries, signatures, and deduplication. Decouples heavy side effects (emails, indexing) from request paths. Acts as the backbone for integrations and operational automation.

**Main entities:** EventOutbox, WebhookSubscription, WebhookDelivery, EventLog

---

### **Notifications**

Sends customer/admin notifications (email/SMS) using templates and i18n keys. Triggers from domain events and runs asynchronously with retries and delivery logging. Keeps a full audit of what was sent and why.

**Main entities:** NotificationTemplate, NotificationMessage, NotificationLog, NotificationProviderConfig

---

### **Search Indexing**

Keeps the search engine in sync with catalog, pricing, and availability changes. Consumes events and updates indexes asynchronously and idempotently. Supports facets/filters based on attributes and categories.

**Main entities:** SearchDocument, IndexJob, IndexSyncState

---

### **Store Settings & Content**

Stores operational configuration for the shop: currencies/locales, legal pages, policies, and SEO settings. Exposes admin-managed settings used by storefront and checkout. Can include simple CMS-style pages where needed.

**Main entities:** StoreSettings, LocaleConfig, SEOSettings, ContentPage, ContentBlock

## **4) Domain workflows (core flows)**

### **4.1 Browse → Search → Product view**

User discovers products via categories, collections, and search. The system returns product cards and product details with variant options, pricing, and availability signals. Search and listings must support filters based on **custom attributes** (facets) and standard fields (category, price range). Responses should be fast and cache-friendly.

**Modules involved:** Catalog, Attributes, Pricing, Inventory, Search Indexing

**Key entities:** Product, ProductVariant, Category, AttributeDefinition/Value, VariantPrice, StockLevel, SearchDocument

---

### **4.3 Checkout → Reservation → Payment intent**

Checkout starts from a cart and collects shipping/billing addresses and customer contact details. The system validates shipping eligibility (zone/rates) and computes final totals (items, discounts, shipping, taxes). Inventory is **reserved with TTL** for the selected quantities to prevent oversell. A **payment intent** is created with the provider and stored internally, tied to the checkout and idempotency key.

**Modules involved:** Checkout, Inventory, Pricing & Promotions, Shipping & Fulfillment, Payments

**Key entities:** Checkout, AddressSnapshot, InventoryReservation, ShippingMethod/Zone/Rate, PaymentIntent

---

### **4.4 Place Order (idempotent) → Order snapshot**

When the customer confirms checkout, the system creates an **Order** atomically and stores immutable snapshots: line items (title/SKU/options/attributes), prices, taxes, discounts, and address snapshots. The order creation endpoint must be **idempotent** to handle retries. Inventory reservations are converted into a “committed” state (or released appropriately on failure). An order confirmation event is emitted to the outbox.

**Modules involved:** Orders, Checkout, Inventory, Pricing & Promotions, Events & Webhooks

**Key entities:** Order, OrderItem, OrderAddressSnapshot, InventoryReservation, EventOutbox

---

### **4.5 Payment confirmation via webhooks (source of truth)**

Payment providers call our webhook endpoints for intent status updates (authorized/captured/failed). Webhook handling must be verified (signature), deduplicated, and idempotent. On successful capture, the system transitions the order to **Paid**, records transactions, and emits domain events. On failure, it marks payment as failed and may reopen checkout/cart depending on policy.

**Modules involved:** Payments, Orders, Events & Webhooks

**Key entities:** PaymentIntent, PaymentTransaction, Order, EventOutbox, WebhookDelivery (outbound)

---

### **4.6 Fulfillment → Shipment → Tracking updates**

After an order is paid, warehouse/admin creates a **Fulfillment** (full or partial). The system decrements stock (if not already done on commit) and records inventory movements. A **Shipment** is created with carrier details and tracking number/URL. Tracking events update shipment and fulfillment status until delivered; customers can query order status and tracking.

**Modules involved:** Shipping & Fulfillment, Orders, Inventory, Notifications, Events & Webhooks

**Key entities:** Fulfillment, FulfillmentItem, Shipment, TrackingEvent, InventoryMovement, OrderStatusHistory

---

### **4.7 Returns (RMA) → Refund → Restock / Exchange**

Customer or admin creates a **Return Request (RMA)** referencing order items and quantities. Return shipping may be issued (label/tracking). Once items are received and inspected, the system triggers a **Refund** (full/partial) and performs **Restock** via inventory movements, depending on item condition. Exchanges create a new fulfillment path for replacement items and adjust financial deltas if needed.

**Modules involved:** Returns & Exchanges, Payments, Inventory, Orders, Shipping & Fulfillment

**Key entities:** ReturnRequest (RMA), ReturnItem, ReturnShipment, Refund, RefundAllocation, Restock, Exchange

---

### **4.8 Notifications (customer + admin)**

Key lifecycle milestones trigger notifications asynchronously: order placed, payment confirmed, shipment created, delivered, return approved, refund processed. Templates are localized via i18n keys and populated from order snapshots. Delivery results are logged and retried via worker.

**Modules involved:** Notifications, Events & Webhooks, Orders

**Key entities:** NotificationTemplate, NotificationMessage, NotificationLog, EventOutbox

---

### **4.9 Events/Webhooks delivery (outbound) + retries**

All important domain changes produce events written to **EventOutbox** in the same transaction as the state change. The worker processes the outbox, delivering webhooks to subscribed endpoints with signatures, retries, and backoff. Delivery attempts are persisted for observability and debugging.

**Modules involved:** Events & Webhooks, Worker

**Key entities:** EventOutbox, WebhookSubscription, WebhookDelivery, EventLog

---

### **4.10 Operational flows (admin maintenance)**

Admins manage catalog publishing, pricing updates, inventory adjustments, and order operations (cancel, refund, fulfill). Every sensitive action is permission-checked and produces an audit/timeline entry. Bulk operations should be designed to be safe, resumable, and observable.

**Modules involved:** Admin APIs across Catalog/Pricing/Inventory/Orders, Auth & Access, Events

**Key entities:** AdminUser, Role/Permission, OrderStatusHistory/Timeline, InventoryMovement, EventLog

## **4.2 Cart lifecycle (guest + logged-in) — UPDATED**

**Cart storage model (source of truth).** PostgreSQL is the persistent source of truth for all cart data. Redis serves as a write-through hot cache for active carts, providing sub-millisecond reads during the shopping session. If Redis is lost (eviction, restart), carts are transparently reloaded from PostgreSQL — consistent with the NFR rule that Redis is ephemeral and rebuildable.
• Cookie stores only the opaque cart_token (UUID v4). No cart data in the cookie.
• Guest cart: identified by cart_token. Server resolves token → Cart record (PostgreSQL, cached in Redis).
• Authenticated cart: identified by customer_id. One ACTIVE cart per customer (DB unique constraint).
• Write path: mutations write to PostgreSQL first, then update Redis cache.
• Read path: read from Redis; on cache miss, load from PostgreSQL and populate Redis.
• TTLs: guest carts expire after 30 days (Redis TTL + nightly PostgreSQL cleanup job). Abandoned carts (no activity for 90 days) are hard-deleted.
• Cart merge on login follows section 4.2 rules. Stock limits are enforced: merged quantities exceeding available stock are capped with per-item warnings returned to the client.

### **Core rules**

- **Guest cart is stored client-side** via a cart_token in cookies (or local storage) and represents a server-side cart (guest cart).
- **A customer must have exactly one ACTIVE cart** at any time.
- **On login**, we **merge** the guest cart into the customer’s active cart (or adopt it), then invalidate the guest token.

### **Cart identity**

- **Guest:** cart_token (cookie) → resolves to Cart(guest_token=cart_token, status=ACTIVE, customer_id=NULL)
- **Logged-in:** customer_id → resolves to Cart(customer_id, status=ACTIVE)

### **Merge on login (deterministic)**

When login happens and the request includes a cart_token:

1. Load **guest cart** by guest_token (must be ACTIVE).
2. Load the **customer’s active cart** (create if missing).
3. Merge items:
    - same variant_id → **sum quantities**
    - enforce rules: max qty / sellability / stock constraints
4. Recalculate totals (pricing, discounts, taxes estimate if applicable).
5. Mark guest cart as MERGED (or ABANDONED) and **rotate/delete the cookie token**.
6. Return the customer active cart as the single source of truth.

### **Single active cart enforcement**

- DB rule: **only one ACTIVE cart per customer**
    - unique index: (customer_id) WHERE status='ACTIVE'
- Guest token uniqueness:
    - unique index: (guest_token) WHERE status='ACTIVE'
- Concurrency:
    - optimistic locking on cart (version) to handle multi-tab updates safely

### **Edge cases (policy)**

- If guest cart is missing/expired → keep customer active cart unchanged.
- If merged quantities exceed available stock → cap quantities and return per-item warnings.
- If customer already has an active cart on another device → merge still applies deterministically into the single ACTIVE cart.

**Modules involved:** Cart, Catalog, Inventory, Pricing & Promotions, Auth & Access

**Key entities:** Cart, CartItem, Customer, ProductVariant, InventoryReservation (optional at cart stage), VariantPrice

## **Product filters & facets (with custom attributes)**

### **Goals**

- Support filtering on both **standard fields** (category, price, availability) and **custom attributes** (unknown in advance).
- Filters must be **fast** for listing pages (category/search) and support **facets** (counts per value/range).
- Attribute filtering must be consistent across **Catalog API** and **Search engine**.

---

## **Filter types (what we support)**

### **A) Standard filters (always available)**

- **Category / Collection**
- **Price range** (min/max)
- **Availability**
    - in stock / out of stock
    - optionally: “available for delivery in zone”
- **Brand / Vendor** (if we add it as a standard product field)
- **Rating** (if we collect reviews later)
- **Free shipping / Shipping method** (optional, but can be derived later)

**Data sources:** Postgres + Search index (preferred for speed)

---

### **B) Custom attribute filters (dynamic)**

Custom attributes are defined by AttributeDefinition and used as filters when filterable=true.

We support:

1. **Enum / Multi-enum**
    
    e.g. color=red, material=cotton, features=[wireless, waterproof]
    
2. **Numeric range**
    
    e.g. power: 40..60, size: 10..12, supports units
    
3. **Boolean**
    
    e.g. wireless=true
    
4. **Text (limited)**
    
    Usually not a “facet” filter; used for search, not filtering. If needed, allow exact-match only.
    

---

## **Facets (UI-driven filter lists)**

A facet is a filter option + count, e.g. Color: Red (12), Blue (7).

We will generate facets for:

- Enum / Multi-enum attributes
- Category/Collection
- Availability
- Price buckets (optional, pre-defined buckets)

**Rule:** only attributes with filterable=true AND facetable=true appear in facets.

---

## **Modeling rules (Attributes → filters)**

### **AttributeDefinition fields required for filtering**

- code (unique)
- scope: PRODUCT | VARIANT | BOTH
- data_type: enum | multi_enum | number | boolean | string | json
- filterable (bool)
- facetable (bool)
- sortable (bool)
- unit (optional)
- validation (min/max, allowed values)

### **Scope rules**

- If attribute scope is **VARIANT**, filters operate on variants but return **products** (grouped).
    
    Example: color is variant-level; product matches if **any** variant matches.
    
- If attribute scope is **PRODUCT**, it’s a direct product match.
- If BOTH, we define precedence:
    - filtering checks variant first if filter is “variant attributes” OR combine with OR logic (we should decide and document).

---

## **Query format (logical model)**

We support:

- AND across different filters (category AND price AND color)
- OR within a single attribute (color=red OR blue)
- Multi-select for enums
- Range for numbers

**Example logical filter:**

- category = “Shoes”
- price: 100..200
- attr.color IN [black, white]
- attr.size BETWEEN 42..44
- availability = in_stock

---

## **Where filters are executed (performance decision)**

### **Default: Search engine is the source of truth for listing pages**

- Listing/search pages use **Meilisearch** for:
    - filtering
    - facets
    - sorting
    - pagination
- Postgres remains the source of truth, but not queried for filter-heavy pages.

### **Postgres is used for:**

- Admin screens (complex joins, authoritative edits)
- Exact product details (by slug/id)
- Back-office reporting

---

## **Search index shape (what we store)**

We store **one document per variant** OR **one document per product** (choose one).

For variant-level attributes, **variant documents** are usually simpler.

### **Option 1: Variant documents (recommended)**

- Document = variant
- Includes duplicated product fields (title, category ids, collection ids, product slug)
- Includes:
    - price
    - in_stock (derived)
    - attrs (flattened fields)

**Pros:** easy filtering on color/size, accurate availability per variant

**Cons:** need grouping to show products (we implement product grouping in API layer)

### **Option 2: Product documents**

- Document = product
- Must include aggregated variant attributes and min/max price, availability flags, etc.

**Pros:** simpler UI feed

**Cons:** complex to keep accurate for variant filters (color+size combos), harder facets

**Recommendation:** **Variant documents** + group by product in Store API response.

---

## **Attribute flattening convention (for search filters)**

We keep attribute fields in a predictable form:

- enums: attr_<code> = "red" or ["red","blue"]
- numbers: attr_<code>_num = 42.0 (normalized units if needed)
- booleans: attr_<code>_bool = true

Additionally:

- keep raw JSON for debugging: attr_raw

---

## **Sorting (what can be sorted)**

- price asc/desc (variant price)
- newest (product created_at)
- popularity (later)
- custom attributes with sortable=true (numbers, enums limited)

---

## **Edge cases / correctness rules**

- **Attribute changes** must trigger re-indexing.
- **Price changes** must trigger re-indexing.
- **Stock changes** should update in_stock quickly (async + optionally Redis fast path).
- If attribute is removed from schema, it must be removed from facets and filters gracefully.

---

## **Decisions to lock now**

1. **Index strategy:** Variant documents vs Product documents
    
    → Recommend: **Variant documents**
    
2. **Facet source:** always from search engine (fast)
3. **Attribute types supported as filters:** enum/multi_enum/number/bool (text exact-match only)

## **Admin UI stack (v1)**

### **Core**

- **React + TypeScript**
- **Vite** (build/dev server)
- **Tailwind CSS v4** (design tokens + responsive styling)
- **React Router** (routing)
- **GraphQL client:** **Apollo Client** (default)

---

### **UI foundation**

- **shadcn/ui + Radix UI**
    
    Accessible primitives (Dialog, Dropdown, Tabs, Tooltip, Drawer) that fit Tailwind and are easy to theme/customize.
    

---

### **i18n (translations)**

**Scope: UI translations only (Phase 1).** Admin UI and Storefront UI strings are translated via i18next. This covers navigation labels, form labels, validation messages, error messages (errors.<code>), status labels, and notification templates. Multilingual product content (product names, descriptions, category names in multiple languages) is deferred to Phase 2 — the DB schema includes locale columns from day 1 to enable this without migration (see Key Constraints).

- **i18next + react-i18next**
- Namespaced translations by area (lazy-load per route), e.g.:
    - common, auth, catalog, orders, customers, settings
- Keys convention: admin.orders.status.paid, admin.catalog.product.title

---

### **Dark / Light theme**

- Tailwind + **CSS variables tokens**
- Theme switcher in top bar
- Storage: localStorage + respects prefers-color-scheme
- Implementation: class="dark" on html

---

### **Admin layout (sidebar-first)**

- **Desktop:** fixed left sidebar + content area
- **Mobile:** sidebar as **drawer** (hamburger menu)
- **Top bar:** search (optional), notifications, user menu, **theme toggle**, **language switch**

---

### **Data tables (admin-critical)**

- **TanStack Table** for sortable/filterable/paginated tables
- Row actions via **context menu (3 dots)**
- Bulk actions (multi-select)
- Persisted table preferences (optional): column visibility, sorting

---

### **Forms & validation**

- **React Hook Form**
- **Zod** schemas
- Backend error codes mapped to i18n messages (consistent UX)

---

### **Suggested sidebar modules (navigation)**

- Dashboard
- Catalog
    - Products
    - Categories / Collections
    - Attributes (custom fields)
- Orders
- Customers
- Inventory
- Pricing & Promotions
- Shipping & Fulfillment
- Returns & Refunds
- Webhooks & Events
- Notifications
- Settings (store, locales, SEO)

---

### **Project conventions**

- Pages: *.page.tsx
- Components: *.component.tsx
- Modals/Drawers: *.modal.tsx
- Barrel exports: index.ts
- Feature-first folder structure (by module), shared UI primitives in shared/ui

## **Error handling & i18n (API contract)**

**Canonical API error contract.** This section defines the single error model used across the entire product. In GraphQL, business errors are returned as union payload types implementing the UserError interface (see section 7.1). The mapping is:
• UserError.code = errCode (UPPER_SNAKE_CASE, stable, machine-readable)
• UserError.message = errorMessage (human-readable fallback)
• UserError.path = field context (replaces fieldErrors[].field for GraphQL)
Frontend always resolves: i18n.t('errors.' + code) — if key missing, display message.
For non-GraphQL endpoints (REST webhooks, health), use the JSON envelope { "errCode", "errorMessage" } described below. The errCode values are shared across both formats.

**GraphQL mutation payload example (canonical pattern):**

`mutation { addToCart(cartId: "...", input: { variantId: "...", quantity: 2 }) {
  ... on AddToCartSuccess { cart { id items { id quantity } } }
  ... on InsufficientStockError { code message availableQuantity requestedQuantity }
  ... on NotFoundError { code message resourceType resourceId }
  ... on ValidationError { code message field }
} }

The FE pattern-matches on __typename, reads code for i18n lookup, and uses message as fallback.`

### **1) Backend → Frontend error format**

Any error returned from the backend to the frontend **must** follow this structure:

```
{
  "errCode": "EMPTY_CART",
  "errorMessage": "Cart is empty"
}
```

**Rules**

- errCode is **mandatory**, stable, machine-readable (**UPPER_SNAKE_CASE**).
- errorMessage is **mandatory**, human-readable, and used as a **fallback** only.
- No business/domain error should be returned as plain text without errCode.

---

### **2) Frontend translations for errors**

The frontend must display localized messages based on errCode.

**Resolution rule**

- Translate via: errors.<errCode>
    
    Example: errors.EMPTY_CART
    
- If translation key is missing → display errorMessage.

**Recommended i18n structure**

- Namespace: errors
- Keys: errors.EMPTY_CART, errors.OUT_OF_STOCK, errors.INVALID_COUPON, etc.

---

### **3) Applies to**

- **GraphQL API**: all domain/business errors from queries and mutations.
- **Auth/Admin/Store flows**: consistent error model across the entire product.
- Provider webhook endpoints are primarily internal, but any UI-consumed endpoints must still return structured errors.

---

### **4) Optional: field-level validation errors (recommended)**

For forms, backend may return field-level details while keeping the top-level contract:

```
{
  "errCode": "VALIDATION_ERROR",
  "errorMessage": "Validation failed",
  "fieldErrors": [
    { "field": "email", "errCode": "INVALID_EMAIL", "errorMessage": "Invalid email" }
  ]
}
```

Frontend translates both the top-level and each fieldErrors[].errCode using the same errors.<errCode> rule.

## **6) Non-Functional Requirements (NFR) (v1)**

### **Performance**

- **Store listing/search (GraphQL):** p95 ≤ **300–500ms** (cached), p95 ≤ **800ms** (uncached).
- **Product details:** p95 ≤ **500ms**.
- **Cart mutations (add/remove/update):** p95 ≤ **400ms**.
- **Checkout finalize / place order:** p95 ≤ **1.5–2.5s** (provider latency excluded where possible).
- **Background jobs:** webhooks/notifications processed within **< 30s** in normal conditions.

### **Scalability**

- Horizontal scale for **API** and **Worker** independently.
- Search is the primary engine for listing/filtering (Meilisearch) to avoid DB-heavy queries.
- Redis is required for caching, queues, and concurrency controls (locks where needed).

### **Availability & resiliency**

- API must degrade gracefully if search is down (fallback limited browsing or “temporarily unavailable” with structured errors).
- Provider webhook handling is **idempotent** and safe under retries/duplicates.
- Outbox + worker guarantees eventual delivery of side effects (webhooks, emails, indexing).

### **Data durability (Backups / Recovery)**

- Automated Postgres backups with defined **RPO/RTO** targets (to be set per environment).
- Ability to restore to a point-in-time (PITR) if enabled.
- Redis treated as **ephemeral** (rebuildable), not a source of truth.

### **Security baseline**

- Rate limiting on auth and mutation-heavy endpoints.
- RBAC for admin; least-privilege permissions.
- Secrets never stored in DB in plaintext (use secret manager or encrypted at rest).
- Signed webhooks + strict verification for inbound provider callbacks.
- Audit trail for all critical admin actions.

### **Observability**

- Structured logs (request id / trace id correlation).
- Traces (OpenTelemetry) for API and worker.
- Metrics dashboards for: latency, error rates, job lag, webhook delivery success rate.

### **Data lifecycle**

- Immutable financial snapshots on orders (items, totals, addresses, taxes).
- Clear retention policy for:
    - webhook deliveries logs
    - notification logs
    - auth/session records

---

## **7) API conventions (v1)**

### **API boundaries**

- **GraphQL** is primary API for Store + Admin.
- **REST** is used only for:
    - inbound provider webhooks (payments/shipping)
    - health checks

### **Schema evolution (versioning)**

- No breaking changes in place.
- Use **deprecations** with a defined removal window.
- Payload versioning for events/webhooks (see Events section).

### **Pagination**

- Default: **cursor-based pagination** (connections pattern).
- Standard inputs: first, after, last, before.
- Responses include pageInfo and stable cursors.

### **Filtering & sorting**

- Unified filter input across listing endpoints (category/search/collection).
- AND across filter groups; OR within a single facet field.
- Sorting is explicit and whitelisted (price, newest, selected attributes marked sortable).

### **Idempotency**

- Required for:
    - place order
    - create payment intent
    - refund operations
- Standard: Idempotency-Key (header) + server-side idempotency storage and replay of the same response.

### **Error model (mandatory)**

- Any business error returned to the frontend must be:
    - { errCode: '...', errorMessage: '...' }
- Frontend translates via errors.<errCode>; errorMessage is fallback only.
- Validation may include fieldErrors[] but still must have top-level errCode.

### **Authentication & authorization**

- Store API supports guest + customer auth.
- Admin API requires auth + RBAC permission checks per operation.
- Standardized auth errors: UNAUTHORIZED, FORBIDDEN (as errCodes).

### **Observability headers**

- Each request returns/accepts a request id (e.g. X-Request-Id) for correlation.
- Trace context propagated across services (OTel).

## **8) Events & Webhooks conventions (v1)**

### **Purpose**

Events are the backbone for all side effects and integrations: notifications, search indexing, external webhooks, and internal automation. We guarantee reliable delivery using an **Outbox pattern** and a **Worker** that processes events asynchronously.

---

## **8.1 Event model (internal)**

### **EventOutbox record**

Each event is persisted in Postgres as part of the same transaction that changes domain state.

**Fields (minimum)**

- id (uuid)
- eventType (string, e.g. order.placed)
- eventVersion (int, starts at 1)
- occurredAt (timestamp)
- aggregateType (e.g. order, payment)
- aggregateId (uuid)
- payload (json)
- status (PENDING | PROCESSING | DONE | FAILED | DEAD)
- attemptCount, nextAttemptAt, lastError

### **Processing rules**

- Worker polls/claims events and processes them **idempotently**.
- Failed events are retried with backoff; after max attempts → DEAD.
- Every processing attempt is logged with traceId/requestId correlation.

---

## **8.2 Webhooks (outbound)**

### **Webhook subscription**

External systems subscribe to a set of event types.

**WebhookSubscription fields**

- id
- url
- secret (stored encrypted / via secret manager reference)
- enabled
- subscribedEventTypes[]
- optional: headers (static), description

### **Webhook delivery**

Each outbox event may create N deliveries (one per enabled subscription).

**WebhookDelivery fields**

- id
- subscriptionId
- eventId
- status (PENDING | SENDING | SUCCEEDED | FAILED | DEAD)
- attemptCount, nextAttemptAt
- lastStatusCode, lastError

---

## **8.3 Webhook signing (required)**

### **Signature headers**

- X-Webhook-Id: delivery id
- X-Webhook-Timestamp: unix timestamp (seconds)
- X-Webhook-Signature: HMAC signature

### **Signature algorithm**

- HMAC-SHA256 over:
    
    timestamp + "." + rawBody
    
- Secret is per subscription.
- Receiver must validate:
    - signature matches
    - timestamp is within an allowed skew window (e.g. ±5 minutes)

---

## **8.4 Retry policy (outbound webhooks)**

### **Backoff strategy**

- Exponential backoff with jitter (worker-controlled)
- Suggested schedule: ~1m, 5m, 15m, 1h, 6h, 24h
- Max attempts: configurable (default 6–8)

### **Success criteria**

- HTTP 2xx → success
- HTTP 3xx/4xx/5xx → retry based on rules:
    - default: retry all non-2xx
    - optionally: do not retry selected 4xx (e.g. 410 Gone) if we decide later

### **Timeouts**

- Per request timeout: 5–10s (configurable)
- Concurrency limits per subscription to avoid overload

---

## **8.5 Deduplication & idempotency**

### **Internal**

- Worker processing must be idempotent per eventId.
- Outbox claim uses row-level locking / status transitions to avoid double-processing.

### **External receiver guidance**

- Receivers should treat deliveries as **at-least-once**.
- Use X-Webhook-Id (or eventId) as idempotency key.

---

## **8.6 Payload versioning**

### **Rules**

- Every event has eventVersion starting at 1.
- Backward-compatible changes do not bump major contract for existing consumers; breaking changes require a new version.
- Webhook payload includes explicit version fields.

### **Envelope (recommended)**

All webhook payloads use a consistent envelope:

```
{
  "id": "event_uuid",
  "type": "order.paid",
  "version": 1,
  "occurredAt": "2026-02-24T12:34:56Z",
  "aggregate": { "type": "order", "id": "order_uuid" },
  "data": { }
}
```

---

## **8.7 Inbound provider webhooks (payments/shipping)**

### **Rules**

- Signature verification is mandatory (provider-specific).
- Processing is idempotent:
    - dedupe by provider event id / intent id + status
- Inbound webhook endpoints are REST and return:
    - 2xx only when processing is accepted/handled
    - structured internal logs always (errors tracked via observability)

---

## **8.8 Event catalog (initial list)**

### **Cart / Checkout**

- cart.created
- cart.merged
- checkout.ready
- checkout.completed
- checkout.expired

### **Orders**

- order.placed
- order.cancelled
- order.on_hold
- order.completed

### **Payments**

- payment.intent_created
- payment.authorized
- payment.captured
- payment.failed
- payment.refund_succeeded
- payment.refund_failed

### **Fulfillment / Shipping**

- fulfillment.created
- shipment.label_created
- shipment.in_transit
- shipment.delivered
- shipment.exception

### **Returns**

- return.requested
- return.approved
- return.received
- return.inspected
- return.closed

### **Notifications / Search**

- notification.sent
- search.index_requested
- search.index_completed

════════════════════════════════════════════════════════════

=== 1.2 MVP SCOPE & PHASING ===

**Note:** Status values mentioned in Phase descriptions below are shorthand for readability. The canonical, complete status enums and allowed transitions are defined in section 3.2 STATE MACHINES. In case of any conflict, section 3.2 is authoritative.

════════════════════════════════════════════════════════════

--- PHASE 1 — MVP (Minimum Viable Purchase Flow) ---

Goal: Enable a single end-to-end purchase flow: browse catalog, add to cart, checkout, pay, receive order confirmation.

Auth: Email/password registration & login. JWT access + refresh tokens. Roles: superadmin, admin, customer. Password reset via email. Guest session tokens for anonymous cart/checkout.

Customer Profile: Basic profile (name, email, phone). Address book (CRUD, default billing/shipping). Account creation from guest post-purchase.

Catalog: Products, Variants, Categories (nested tree). Product status: draft/active/archived. Media upload to S3. SEO fields (slug, meta title, meta description). Single locale.

Attributes: Global attribute definitions (Color, Size). Assignment to product types. Variant option values. Types: text, number, boolean, select, multi_select.

Pricing & Promotions: Single base price per variant (minor units, integers). Compare-at price. Coupon codes: percentage off, fixed amount off, free shipping. Single-use and multi-use coupons.

Inventory: Single warehouse. Stock at variant level (on_hand, reserved, available). Decremented on order, restored on cancellation. Low-stock threshold events.

Cart: Server-side (Redis + PostgreSQL). Guest and authenticated. Add/update/remove items. Cart expiry 30 days. Cart merge on login (section 4.2).

Checkout: Multi-step: shipping address → shipping method → payment → review & place. Guest checkout (email required). Tax at checkout. Order creation on successful payment.

Orders: Lifecycle: pending → confirmed → processing → shipped → delivered / cancelled. Immutable snapshots. Confirmation email. Order history for customers. Admin: list, view, update status, cancel.

Payments: Stripe only. Payment Intents (authorize then capture or immediate). Webhook handling. Refund support (full/partial). Status: pending, authorized, captured, refunded, failed.

Shipping & Fulfillment: Flat-rate methods (admin-defined). Zones by country. Single fulfillment per order. Status: unfulfilled, fulfilled, partially_fulfilled. Tracking number + carrier.

Returns & Exchanges: NOT included in Phase 1.

Events & Webhooks: Internal event bus + BullMQ async. Core events: order.placed, payment.captured, payment.failed, inventory.low_stock. Webhook registration with HMAC signing. Retry with exponential backoff (3 attempts).

Notifications: Email only. Templates: order confirmation, shipping confirmation, password reset, welcome. SMTP or SendGrid/SES.

Search Indexing: Meilisearch. Variant-level documents grouped by product. Fields: name, description, category, attributes, price, SKU. Real-time updates via BullMQ. Faceted search.

Store Settings: Store name, currency code, locale, timezone. Tax config (inclusive vs exclusive). Checkout settings. Email sender config.

Admin UI: Full CRUD for all Phase 1 modules. Dashboard with order/revenue metrics.

--- Phase 2 — Growth ---

Goal: Support returns, international selling, advanced promotions, and multi-location inventory.

- Auth: OAuth2 social login (Google, Apple). Two-factor authentication (TOTP). API key management for third-party integrations.
- Customer Profile: Customer groups/segments. Customer notes (admin-only). Wishlist.
- Catalog: Multi-locale product content (i18n on name, description, SEO fields). Digital products / downloadable assets. Product collections (manual and rule-based).
- Attributes: Filterable/searchable attribute flags. Attribute groups for admin UI organization.
- Pricing & Promotions: Multi-currency via PriceList entity (per-currency prices per variant). Automatic promotions (no coupon required): buy X get Y, spend threshold, bundle pricing. Tiered/volume pricing. Promotion scheduling (start/end dates). Promotion stacking rules (combinable vs exclusive).
- Inventory: Multiple warehouses. Warehouse priority / allocation rules. Inventory transfers between warehouses. Split shipment support (multi-warehouse fulfillment).
- Cart: Saved carts / "buy later" list. Cart-level notes.
- Checkout: External address validation (SmartyStreets / Google). Multi-currency checkout (prices resolved from PriceList).
- Orders: Split fulfillment across warehouses. Order editing (admin: add/remove items before fulfillment). Order export (CSV).
- Payments: Additional provider: PayPal. Stored payment methods (Stripe Customer + SetupIntents).
- Shipping & Fulfillment: Carrier-calculated rates (adapter for EasyPost / Shippo). Split shipments. Shipping rules engine (weight-based, price-based). Packing slip generation.
- Returns & Exchanges: Return Merchandise Authorization (RMA) workflow. Return reasons (admin-configurable). Return status: requested > approved > received > refunded / rejected. Exchange flow: return + new order linked. Restocking configurable per return. Refund issued on return completion (auto or manual).
- Events & Webhooks: Event replay (re-deliver failed webhooks). Webhook logs with request/response bodies. Additional events for returns, promotions, inventory transfers.
- Notifications: SMS notifications (Twilio adapter). Notification preferences per customer. Admin notification channels (Slack webhook).
- Search Indexing: Multi-locale index support. Synonym and stop-word configuration. Search analytics (top queries, zero-result queries).
- Store Settings: Multi-currency configuration. Supported locales list. Store policies (return policy, privacy policy — rich text).

--- Phase 3 — Scale ---

Goal: Enable marketplace capabilities, loyalty programs, and AI-driven personalization.

- Auth: Vendor/seller role and permissions. Vendor onboarding flow. Delegated authentication (vendor staff accounts).
- Customer Profile: Loyalty points balance and tier. Customer lifetime value tracking.
- Catalog: Vendor-scoped products (marketplace). Product approval workflow (admin reviews vendor listings). AI-generated product descriptions (LLM integration).
- Attributes: Vendor-specific attributes. Attribute suggestions via ML (auto-categorization).
- Pricing & Promotions: Vendor-specific promotions. Loyalty point earn/burn rules. Dynamic pricing hooks (A/B price testing). AI-driven discount recommendations (personalized offers).
- Inventory: Vendor-managed inventory. Dropship fulfillment model. Inventory forecasting (basic ML: reorder point prediction).
- Cart: Multi-vendor cart (items from different sellers, split at checkout). AI cross-sell/upsell recommendations in cart.
- Checkout: Multi-vendor order splitting (one checkout, multiple vendor orders). Marketplace commission calculation.
- Orders: Vendor order dashboard. Commission ledger and payout tracking. Automated payout scheduling (Stripe Connect).
- Payments: Stripe Connect for marketplace payouts. Split payments (platform fee + vendor payout). Escrow-like hold until fulfillment.
- Shipping & Fulfillment: Vendor-managed shipping. Fulfillment SLA tracking and alerts.
- Returns & Exchanges: Vendor-handled returns (routing rules). Marketplace dispute resolution workflow.
- Events & Webhooks: Vendor-scoped webhook subscriptions. Event streaming (Kafka/NATS adapter for high-throughput).
- Notifications: Push notifications (FCM/APNs). In-app notification center API. AI-personalized email content (product recommendations in transactional emails).
- Search Indexing: Personalized search ranking (user behavior signals). AI-powered similar products and customers also bought. Vector search for semantic product discovery.
- Store Settings: Marketplace configuration (commission rates, vendor tiers). Loyalty program configuration. Feature flags for A/B testing.

—————————————————————

========================================

1.3 KEY CONSTRAINTS & DECISIONS

========================================

- Single store per deployment. No multi-tenancy. Each deployment serves exactly one storefront. Isolation is at the infrastructure level.
- Single currency in v1. All monetary values stored in a single currency defined in StoreSettings. Values are integers in minor units (e.g., cents). The PriceList entity schema is designed but not populated until Phase 2.
- Single locale in v1. All content stored in one language. The database schema includes locale columns and a translatable content pattern so i18n can be activated in Phase 2 without migration.
- **i18n scope distinction:** UI translations (Admin UI + Storefront UI labels, error messages, status labels, notification templates) are implemented in Phase 1 via i18next. Multilingual product content (product names, descriptions, SEO text in multiple languages) is Phase 2. "Single locale in v1" refers to product content locale, not UI language — the UI can already switch languages in Phase 1.
- Single warehouse in v1. Inventory tracked against one location. The warehouse_id foreign key exists on inventory records from day one; Phase 2 enables multiple warehouses.
- Stripe as first payment provider. All payment operations go through a PaymentProvider adapter interface. Stripe is the only concrete implementation in Phase 1. Adding PayPal or others requires implementing the same interface.
- Guest checkout supported. Customers can complete a purchase without creating an account. A guest session token is issued for cart and checkout operations. Email is collected at checkout for order communication.
- Variant-level search documents, grouped by product in API. Meilisearch indexes one document per variant (includes variant-specific price, SKU, attributes). The GraphQL API groups variants under their parent product in search results, with aggregated facets.
- Monolith with modular boundaries. The codebase is a single NestJS application organized into feature modules with explicit public APIs (module exports). Modules communicate via the internal event bus and injected services — never via direct database access across module boundaries.
- Two deployment units: API server + Worker. The API server handles HTTP/GraphQL requests. The Worker process consumes BullMQ queues (email sending, search indexing, webhook delivery, inventory sync, media cleanup). Both units share the same codebase; the entry point determines the role.
- Soft delete for customer-facing entities; hard delete for ephemeral data. See Soft Delete Policy below for the full breakdown per entity type.
- All prices in minor units (cents) as integers. No floating-point arithmetic for monetary values anywhere in the stack. The price column type is integer (or bigint where overflow is possible). Currency formatting is a frontend concern.
- UTC everywhere; frontend converts. All timestamps stored and transmitted as UTC (ISO 8601). The API never accepts or returns localized times. The timezone field in StoreSettings is informational for frontend rendering.
- Email-only notifications in v1. The notification system uses a NotificationChannel interface. Only the EmailChannel implementation exists in Phase 1. SMS and push added in Phase 2 and 3 respectively.
- No marketplace / multi-vendor in v1. All products belong to the store operator. There is no vendor entity, no commission logic, and no split payments until Phase 3.
- Product media via S3-compatible storage; CDN in production. Media files are uploaded to an S3-compatible bucket (AWS S3, MinIO for local dev). The API returns a base URL that can be swapped to a CDN origin (CloudFront, Cloudflare R2) via environment configuration.

—————————————————————

========================================

BUSINESS POLICIES

========================================

--- Guest Checkout Policy ---

- No account required to purchase. A guest session is initiated when a visitor first interacts with the cart. The session token (opaque, stored in Redis) grants access to cart and checkout operations.
- Email collected at checkout. The guest provides an email address during the checkout flow. This email is used for order confirmation, shipping updates, and is stored on the Order record.
- Post-purchase account creation. After a successful order, the confirmation page and email offer the guest an option to create an account with a password. If accepted, the guest session is upgraded to an authenticated customer.
- Guest orders are claimable. If a guest later registers with the same email, all prior guest orders associated with that email are automatically linked to the new customer account.
- Cart merge on login. When an authenticated customer logs in and a guest cart exists in the same session, the carts are merged according to the rules defined in section 4.2. The authenticated cart is the surviving cart; guest cart items are appended.
- Guest data retention. Guest carts expire after the configured TTL (default: 30 days). Completed guest orders follow the same retention rules as authenticated orders. Abandoned guest checkout sessions are cleaned up after 24 hours.

--- Multi-Currency (v1 Decision) ---

- V1: single store currency. The store operates in one currency, defined by the currency_code field in the StoreSettings table (e.g., USD, EUR, GBP). All prices, discounts, shipping costs, and tax amounts are stored in this currency.
- All monetary values as integers in minor units. A product priced at $29.99 is stored as 2999. This eliminates floating-point rounding errors across all calculations (subtotals, tax, discounts, refunds).
- Currency code accompanies all monetary API responses. Every GraphQL type that includes a monetary field also includes the currencyCode field so the frontend can format correctly.
- Frontend is responsible for display formatting. The API returns raw integer values and the currency code. Locale-aware formatting (symbol, decimal separator, grouping) is handled client-side.
- V2 expansion hook: PriceList entity. The database schema includes a price_list table from Phase 1 (created but unused). In Phase 2, each PriceList represents a currency. The pricing resolution logic will check: PriceList override > base variant price.

--- Tax Calculation Strategy ---

- V1: built-in tax rules. Tax is calculated using three tables: TaxCategory (groups products by tax treatment), TaxZone (defines geographic regions), TaxRate (links TaxCategory to TaxZone with a rate in basis points).
- Tax calculated at checkout, not at browse time. Accurate tax is computed once the shipping address is known during checkout.
- Tax-inclusive vs tax-exclusive is configurable per store. tax_inclusive = true: prices entered by admin include tax, extracted at checkout. tax_inclusive = false: prices are net, tax added on top at checkout.
- Tax snapshots on Order. When an order is placed, the resolved tax amounts are stored immutably on the OrderTaxLine records. Changes to tax rates after order placement do not affect existing orders.
- V2: external tax provider adapter. A TaxCalculator interface exists from Phase 1 with a BuiltInTaxCalculator implementation. In Phase 2, adapters for TaxJar and Avalara will implement the same interface.

--- Soft Delete Policy ---

- Customer: Soft delete. deleted_at timestamp set. Excluded from all queries by default. PII anonymized after configurable grace period (default: 30 days). Auth tokens invalidated immediately.
- Product, Variant: Soft delete. deleted_at timestamp set. Removed from search index immediately. Existing orders retain immutable snapshots. Admin can restore within grace period.
- Category: Soft delete. deleted_at timestamp set. Child categories are recursively soft-deleted. Products in the category are not deleted but lose the category association.
- Order: Soft delete. deleted_at timestamp set. Rare - typically only for test/fraudulent orders. Financial records (payment, tax) are preserved regardless.
- Cart: Hard delete. Carts are ephemeral. Expired carts purged by scheduled BullMQ job. Active carts in Redis evicted on expiry; PostgreSQL records batch-deleted nightly.
- Checkout Session: Hard delete. Abandoned checkout sessions deleted 24 hours after last activity. Completed sessions deleted after order creation.
- Auth Sessions / Refresh Tokens: Hard delete. Expired tokens purged on rolling basis. Revoked tokens deleted immediately.
- Events & Webhook Logs: Retention-based cleanup. Default retention: 90 days (configurable). Scheduled job deletes records older than retention window.
- Notification Logs: Retention-based cleanup. Same 90-day default retention.
- Media Assets: Soft delete on DB record. S3 object not immediately deleted. Background job permanently deletes S3 objects after grace period (default: 7 days).
- Inventory Movements: Never deleted. All stock adjustments, reservations, and releases are append-only audit records.
- Audit Log Entries: Never deleted. All admin actions permanently retained. Storage is append-only.
- Price History: Never deleted. Historical price changes retained for analytics and dispute resolution.

--- Data Seeding & Demo Store ---

Seed scripts at src/database/seeds/ with CLI: npm run seed (dev) and npm run seed:demo (demo data). Idempotent (upsert logic). Environment guard: refuses to run if NODE_ENV=production.

>> Demo Store Dataset

- Categories (5): Electronics (15 products), Clothing (12), Home & Kitchen (10), Sports & Outdoors (8), Books & Media (5)
- Products (50 total): 1-4 variants each (~120 total variants). Includes name, description, 2-3 images, SEO slug, meta description. Price range: $4.99 to $999.99.
- Attributes: Color (8 options), Size (varies by category), Material (5 options), Weight (number).
- Promotions: 3 active coupons - WELCOME10 (10% off, single-use), SAVE20 ($20 off over $100), FREESHIP (free shipping). 2 products with compare-at prices.
- Tax: 1 TaxCategory (Standard), 2 TaxZones: US Domestic (8.75%), EU Standard (20%).
- Shipping: 2 methods - Standard ($5.99, 5-7 days), Express ($14.99, 1-2 days). 1 zone: Worldwide.

>> Test Accounts

- Superadmin: superadmin@example.com | Full system access
- Admin: admin@example.com | Store management access
- Customer 1 (Alice): alice@example.com | 5 orders (mixed statuses)
- Customer 2 (Bob): bob@example.com | 2 orders (1 delivered, 1 cancelled)
- Customer 3 (Carol): carol@example.com | 0 orders, 3 items in cart, 2 saved addresses

========================================

3.1 MODULE DEPENDENCY MAP

========================================

--- Layer Architecture ---

Layer 1 (Core): Auth & Access, Store Settings

Layer 2 (Foundation): Catalog, Attributes, Customer Profile

Layer 3 (Commerce): Pricing & Promotions, Inventory, Cart, Search Indexing

Layer 4 (Transaction): Checkout, Payments, Orders, Shipping & Fulfillment

Layer 5 (Post-sale): Returns & Exchanges

Cross-cutting: Events & Webhooks, Notifications

--- Dependency Rules ---

- Downward only. A module may import from modules in the same layer or any lower layer, never upward.
- Declared dependencies only. A module must not import from a peer it does not declare in its NestJS module imports.
- Side-effects via events. Cross-layer side-effects (e.g., order placed triggers inventory decrement) use the internal event bus, not direct service calls.
- Cross-cutting modules are exceptions. Events & Webhooks and Notifications may be injected by any module at any layer.

--- Recommended Build Order ---

- Phase 1 - Core: Auth & Access, Store Settings (zero domain dependencies)
- Phase 2 - Foundation: Catalog, Attributes, Customer Profile (depend only on Auth)
- Phase 3 - Commerce: Pricing, Inventory, Cart, Search (depend on Foundation)
- Phase 4 - Transaction: Checkout, Payments, Orders, Shipping (depend on Commerce)
- Phase 5 - Post-sale: Returns & Exchanges (depend on Transaction)
- Parallel: Events & Webhooks, Notifications (scaffold early, wire handlers per phase)

========================================

3.2 STATE MACHINES

========================================

**This section is the SINGLE SOURCE OF TRUTH for all status enums and allowed transitions.** GraphQL schema enums (section 7.1), event names (section 8.8), and MVP phase descriptions (section 1.2) MUST reference these canonical definitions. Any status values mentioned elsewhere in the document are shorthand — in case of conflict, this section wins.

Terminology: AUTHORIZED = payment provider has reserved funds (hold). CAPTURED = funds transferred to merchant (settlement). CONFIRMED = order acknowledged by system after payment. PAID = order has successful captured payment. Orders use PAID (business event); PaymentIntents use AUTHORIZED/CAPTURED (provider lifecycle).

--- Order State Machine ---

Initial state: DRAFT | Terminal states: COMPLETED, CANCELLED, REFUNDED

States: DRAFT > PLACED > PAYMENT_PENDING > PAID > PARTIALLY_FULFILLED > FULFILLED > COMPLETED. Branches: ON_HOLD (from PLACED/PAID), CANCELLED (from PLACED/PAYMENT_PENDING/PAID), PARTIALLY_REFUNDED > REFUNDED (from PAID/FULFILLED/COMPLETED).

>> Order Transitions

- DRAFT > PLACED: Checkout completes. Side effects: emit order.placed, confirm inventory reservations, send confirmation email.
- PLACED > PAYMENT_PENDING: Payment initiated. Create PaymentIntent, emit order.payment_pending.
- PLACED > CANCELLED: Customer cancels before payment. Release inventory reservations, emit order.cancelled.
- PAYMENT_PENDING > PAID: Payment captured successfully. Commit inventory reservations, emit order.paid.
- PAYMENT_PENDING > CANCELLED: Payment failed/expired. Release reservations, emit order.cancelled.
- PAID > PARTIALLY_FULFILLED: First shipment created. Emit order.partially_fulfilled.
- PARTIALLY_FULFILLED > FULFILLED: All line items shipped. Emit order.fulfilled.
- FULFILLED > COMPLETED: All delivered + return window elapsed. Emit order.completed.
- PAID/FULFILLED/COMPLETED > PARTIALLY_REFUNDED: Partial refund issued. Initiate partial refund via payment provider.
- PARTIALLY_REFUNDED > REFUNDED: Remaining amount refunded. Emit order.refunded.
- Any state > ON_HOLD: Fraud flag/manual review. Pause fulfillment, emit order.on_hold.

>> TTL Auto-transitions

- PAYMENT_PENDING > CANCELLED: 30 minutes. Background job cancels if payment not captured.
- FULFILLED > COMPLETED: 30 days after last delivery. Auto-complete if no return filed.

--- Payment State Machine ---

Initial: CREATED | Terminal: CAPTURED, FAILED, VOIDED, REFUNDED

Flow: CREATED > PENDING > AUTHORIZED > CAPTURED > PARTIALLY_REFUNDED > REFUNDED. Branches: FAILED (from PENDING), VOIDED (from AUTHORIZED).

- CREATED > PENDING: Payment submitted to provider. Store provider reference ID.
- PENDING > AUTHORIZED: Provider authorizes. Store authorization code.
- AUTHORIZED > CAPTURED: Capture request succeeds. Record captured amount, update order to PAID.
- AUTHORIZED > VOIDED: Void request or TTL (7 days). Release authorization hold.
- CAPTURED > PARTIALLY_REFUNDED/REFUNDED: Refund processed (partial or full).
- TTL: AUTHORIZED > VOIDED (7 days), PENDING > FAILED (10 minutes).

--- Checkout State Machine ---

Initial: CREATED | Terminal: COMPLETED, EXPIRED, ABANDONED

Flow: CREATED > CART_ATTACHED > ADDRESS_SET > SHIPPING_SELECTED > TOTALS_FINALIZED > PAYMENT_INITIATED > COMPLETED

- Each step validates input: cart has items, address valid, shipping method available, taxes/discounts calculated, payment intent created.
- Backward navigation allowed: changing address reverts to ADDRESS_SET and recalculates shipping/totals.
- TOTALS_FINALIZED locks prices via snapshot and creates inventory reservations.
- COMPLETED creates Order (PLACED), converts cart to CONVERTED, emits checkout.completed.
- TTL: Any non-terminal > EXPIRED (30 min from last activity), EXPIRED > ABANDONED (24 hours).

--- Fulfillment State Machine ---

Initial: CREATED | Terminal: DELIVERED, CANCELLED, RETURNED_TO_SENDER

Flow: CREATED > PICKING > PACKED > SHIPPED > IN_TRANSIT > OUT_FOR_DELIVERY > DELIVERED. Branches: CANCELLED (from CREATED/PICKING), RETURNED_TO_SENDER (from IN_TRANSIT/OUT_FOR_DELIVERY).

- CREATED > PICKING: Warehouse begins picking items. PICKING > PACKED: Items picked and packed.
- PACKED > SHIPPED: Carrier scans package, tracking number assigned, emit fulfillment.shipped, send shipping email.
- SHIPPED > IN_TRANSIT > OUT_FOR_DELIVERY > DELIVERED: Tracking webhook updates from carrier.
- DELIVERED: Emit fulfillment.delivered, update parent order if all fulfillments delivered.

--- Return State Machine ---

Initial: REQUESTED | Terminal: REFUND_ISSUED, REJECTED, CANCELLED

Flow: REQUESTED > APPROVED > ITEMS_SHIPPED > ITEMS_RECEIVED > INSPECTING > REFUND_ISSUED. Branches: REJECTED (from REQUESTED/INSPECTING), EXCHANGE_CREATED (from INSPECTING).

- REQUESTED: Customer files return. Auto-approve if within policy, else admin reviews.
- APPROVED: Generate return shipping label, emit return.approved, send return instructions.
- ITEMS_RECEIVED > INSPECTING: Warehouse receives items, verifies condition.
- INSPECTING > REFUND_ISSUED: Items pass inspection. Initiate refund, restock inventory, emit return.refunded.

--- Cart State Machine ---

States: ACTIVE > MERGED / CONVERTED / EXPIRED / ABANDONED. ACTIVE is default on creation. MERGED when guest cart merges into authenticated cart. CONVERTED when checkout completes. EXPIRED after TTL (30 days). ABANDONED after 90 days with no activity.

--- Inventory Reservation State Machine ---

States: PENDING > CONFIRMED / RELEASED / EXPIRED. PENDING created at checkout totals finalization. CONFIRMED when order is placed. RELEASED on cancellation/expiry. EXPIRED after TTL (matches checkout TTL). Reservations decrement 'available' but not 'on_hand'. Confirmation decrements 'on_hand'.

========================================

3.3 DEPLOYMENT ARCHITECTURE

========================================

--- Development Environment (Docker Compose) ---

- api: NestJS app in dev mode (hot reload). Ports: 3000 (HTTP), 9229 (debug).
- worker: Same image, BullMQ consumer mode. Shares codebase volume.
- postgres: PostgreSQL 16. Port 5432. Data persisted in named volume.
- redis: Redis 7. Port 6379. Used for BullMQ, cart sessions, caching.
- meilisearch: Meilisearch latest. Port 7700. Search index data in named volume.
- minio: S3-compatible storage. Ports 9000/9001. Bucket auto-created on startup.
- mailhog: SMTP trap for email testing. Ports 1025/8025.

--- Production v1 (Single Server) ---

- Single VPS/EC2: Nginx reverse proxy > API container + Worker container. Managed PostgreSQL (RDS/Supabase). Managed Redis (ElastiCache/Upstash). Managed Meilisearch (Meilisearch Cloud). S3 bucket + CloudFront CDN.
- Deployment: Docker images pushed to registry. docker-compose pull + docker-compose up -d. Zero-downtime via rolling restart.

--- Production v2 (Horizontal Scale) ---

- Load balancer (ALB) > 2+ API containers (ECS/K8s). 1+ Worker containers (auto-scale based on queue depth). Managed PostgreSQL with read replicas. Redis cluster. S3 + CloudFront.
- API containers are stateless. Sessions and carts stored in Redis. Media stored in S3. No local filesystem state.

========================================

CACHING STRATEGY

========================================

- Product catalog (read-heavy): Redis cache, TTL 5 min, invalidate on product.updated event.
- Category tree: Redis cache, TTL 15 min, invalidate on category.updated. Entire tree cached as single key.
- Store settings: Redis cache, TTL 30 min. Rarely changes. Invalidate on settings.updated.
- Shipping rates: Redis cache per (address_hash, cart_hash), TTL 10 min.
- Tax rates: Redis cache per TaxZone, TTL 1 hour. Invalidate on tax config change.
- **Cart:** Redis serves as a write-through hot cache for active carts (PostgreSQL is the persistent source of truth). Redis TTL matches cart expiry (30 days for guest carts). On Redis miss, cart is reloaded from PostgreSQL transparently. This is consistent with the NFR rule: Redis is ephemeral and rebuildable.
- **NOT cached (real-time accuracy required):** inventory counts, checkout sessions, payment state, order data.

========================================

CONCURRENCY PATTERNS

========================================

--- 1. Inventory Reservation (Pessimistic Lock) ---

- Use SELECT ... FOR UPDATE SKIP LOCKED on inventory_level row. Decrement available within transaction. If available < requested, throw InsufficientStockError. Prevents overselling under concurrent checkouts.

--- 2. Cart Merge (Last-Write-Wins with Merge) ---

- On login, load both guest cart and authenticated cart. For each variant: if exists in both, sum quantities (cap at max_quantity). If exists in one, copy to merged cart. Delete guest cart atomically. Use Redis WATCH/MULTI for the merge operation.

--- 3. Payment Webhook Idempotency ---

- Store webhook event_id in payment_webhook_log table with UNIQUE constraint. Before processing: INSERT INTO payment_webhook_log. If conflict (duplicate), return 200 OK without processing. Use database transaction wrapping both the log insert and the state update.

--- 4. Order Placement (Saga Pattern) ---

- Steps: (1) Confirm inventory reservations, (2) Create payment intent, (3) Create order record, (4) Emit order.placed event. Each step has a compensating action. If payment fails after inventory confirmed: release reservations. If order creation fails after payment: void/refund payment.

--- 5. Search Index Consistency ---

- Transactional outbox pattern. On product/variant/price change: write change to outbox table in same DB transaction. BullMQ job polls outbox, pushes updates to Meilisearch. On success, mark outbox entry as processed. Guarantees eventual consistency without distributed transactions.

========================================

MEDIA PROCESSING PIPELINE

========================================

- Upload: Client requests presigned URL from API. Client uploads directly to S3/MinIO. API creates MediaAsset record with status PENDING.
- Processing (BullMQ job): Validate file type/size. Generate thumbnails using Sharp (150x150, 300x300, 600x600, 1200x1200). Convert to WebP + keep original. Upload processed variants to S3 under structured path: /media/{entity_type}/{entity_id}/{variant_name}.webp
- Completion: Update MediaAsset record with variant URLs and status READY. If processing fails, set status FAILED with error message. Cleanup: daily job deletes S3 objects for FAILED assets older than 24 hours.
- CDN: API returns base_url from env config. In production, base_url points to CloudFront/Cloudflare R2 origin. Client constructs full URL: {base_url}/{path}. Cache-Control headers set on S3 objects for CDN caching.

========================================

7.4 AUTH FLOWS

========================================

--- Customer Authentication ---

- Registration: POST /auth/register with email + password. Hash password with bcrypt (12 rounds). Create Customer + User records in transaction. Issue JWT access token (15 min) + refresh token (7 days, stored in DB). Send welcome email via BullMQ.
- Login: POST /auth/login with email + password. Verify bcrypt hash. Issue new token pair. If guest cart exists, trigger cart merge. Rate limit: 5 attempts per email per 15 minutes.
- Token Refresh: POST /auth/refresh with refresh_token. Validate token exists in DB and not expired. Issue new token pair. Rotate refresh token (old one invalidated). Detect token reuse: if refresh token already used, invalidate ALL tokens for that user (potential theft).
- Password Reset: POST /auth/forgot-password with email. Generate reset token (crypto random, 1 hour TTL). Send email with reset link. POST /auth/reset-password with token + new password. Invalidate all existing sessions.

--- Admin Authentication ---

- Same JWT mechanism but separate endpoint: POST /admin/auth/login. Admin tokens include role claim (superadmin, admin). Shorter access token TTL (10 min). Admin actions logged to audit_log table.

--- Guest Context ---

- No authentication required. Guest session token (opaque, UUID) stored in Redis with TTL. Grants access to: cart operations, checkout, product browsing. Does NOT grant access to: order history, profile, admin endpoints. On registration/login, guest session is upgraded/merged.

--- Token Architecture ---

- Access token: JWT, signed with RS256, contains {sub, role, type}. Short-lived (10-15 min). Stateless verification (no DB lookup).
- Refresh token: Opaque (crypto random), stored in refresh_tokens table with {token_hash, user_id, expires_at, used_at}. Long-lived (7 days). Requires DB lookup. Single-use (rotated on each refresh).

========================================

7.1 GRAPHQL SCHEMA DESIGN

========================================

**IMPORTANT: Status enums in this schema MUST match the canonical state machines in section 3.2.** Where simplified enums appear below (e.g. OrderStatus, PaymentIntentStatus, FulfillmentStatus), the section 3.2 definitions are authoritative. The enums below are illustrative of the GraphQL SDL structure; always cross-reference 3.2 for the complete, canonical list of states and allowed transitions.

Error types: UserError.code maps to errCode (see Error handling & i18n section). UserError.message maps to errorMessage. FE resolves errors.<code> for i18n; falls back to message.

--- Common Patterns ---

[CODE] # --- Pagination ---

type PageInfo {
  hasNextPage: Boolean!
  hasPreviousPage: Boolean!
  startCursor: String
  endCursor: String
}

# --- Custom Scalars ---

scalar DateTime
scalar Email
scalar URL
scalar Currency
scalar JSON
scalar UUID

# --- Error Handling Pattern ---

interface UserError {
  message: String!
  code: String!
  path: [String!]
}

type ValidationError implements UserError {
  message: String!
  code: String!
  path: [String!]
  field: String!
}

type NotFoundError implements UserError {
  message: String!
  code: String!
  path: [String!]
  resourceType: String!
  resourceId: String!
}

type InsufficientStockError implements UserError {
  message: String!
  code: String!
  path: [String!]
  availableQuantity: Int!
  requestedQuantity: Int!
}

type AuthorizationError implements UserError {
  message: String!
  code: String!
  path: [String!]
}

Error handling approach: Business-logic errors (validation failures, insufficient stock, not found) are returned as union types so the client can pattern-match. Infrastructure errors (auth failures, rate limiting, unexpected exceptions) are thrown as GraphQL errors with appropriate extensions codes.

--- Catalog Module ---

[CODE] # --- Types ---

type Product {
  id: UUID!
  slug: String!
  name: String!
  description: String
  shortDescription: String
  status: ProductStatus!
  metadata: JSON
  variants: [ProductVariant!]!
  categories: [Category!]!
  collections: [Collection!]!
  media: [MediaAsset!]!
  attributes: [ProductAttributeValue!]!
  defaultVariant: ProductVariant
  priceRange: PriceRange!
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum ProductStatus {
  DRAFT
  ACTIVE
  ARCHIVED
}

type ProductVariant {
  id: UUID!
  sku: String!
  name: String!
  product: Product!
  options: [OptionValue!]!
  attributes: [VariantAttributeValue!]!
  prices: [VariantPrice!]!
  stockLevel: Int!
  media: [MediaAsset!]!
  weight: Float
  dimensions: Dimensions
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Dimensions {
  length: Float!
  width: Float!
  height: Float!
  unit: DimensionUnit!
}

enum DimensionUnit {
  CM
  IN
}

type PriceRange {
  min: Money!
  max: Money!
}

type Money {
  amount: Int!
  currency: Currency!
}

type Category {
  id: UUID!
  slug: String!
  name: String!
  description: String
  parent: Category
  children: [Category!]!
  products(first: Int, after: String): ProductConnection!
  position: Int!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type Collection {
  id: UUID!
  slug: String!
  name: String!
  description: String
  products(first: Int, after: String): ProductConnection!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type MediaAsset {
  id: UUID!
  url: URL!
  altText: String
  mimeType: String!
  width: Int
  height: Int
  position: Int!
}

type ProductAttributeValue {
  definition: AttributeDefinition!
  value: JSON!
}

type VariantAttributeValue {
  definition: AttributeDefinition!
  value: JSON!
}

type AttributeDefinition {
  id: UUID!
  name: String!
  slug: String!
  type: AttributeType!
  options: [AttributeOption!]
}

[CODE] enum AttributeType {
  TEXT
  NUMBER
  BOOLEAN
  SELECT
  MULTI_SELECT
  DATE
  COLOR
}

type ProductConnection {
  edges: [ProductEdge!]!
  pageInfo: PageInfo!
  totalCount: Int!
}

type ProductEdge {
  node: Product!
  cursor: String!
}

# --- Store Queries ---

type Query {
  products(
    first: Int
    after: String
    filter: ProductFilterInput
    sort: ProductSortInput
  ): ProductConnection!

  product(slug: String, id: UUID): Product

  categories(parentId: UUID): [Category!]!
  category(slug: String!): Category

  collection(slug: String!): Collection
  collections(first: Int, after: String): CollectionConnection!
}

input ProductFilterInput {
  categorySlug: String
  collectionSlug: String
  status: ProductStatus
  minPrice: Int
  maxPrice: Int
  currency: Currency
  attributes: [AttributeFilterInput!]
  search: String
}

input AttributeFilterInput {
  slug: String!
  values: [String!]!
}

input ProductSortInput {
  field: ProductSortField!
  direction: SortDirection!
}

enum ProductSortField {
  NAME
  PRICE
  CREATED_AT
  POSITION
}

enum SortDirection {
  ASC
  DESC
}

# --- Admin Mutations ---

type Mutation {
  createProduct(input: CreateProductInput!): CreateProductPayload!
  updateProduct(id: UUID!, input: UpdateProductInput!): UpdateProductPayload!
  publishProduct(id: UUID!): PublishProductPayload!
  archiveProduct(id: UUID!): ArchiveProductPayload!
  deleteProduct(id: UUID!): DeleteProductPayload!

  createProductVariant(
    productId: UUID!
    input: CreateVariantInput!
  ): CreateVariantPayload!

  updateProductVariant(
    id: UUID!
    input: UpdateVariantInput!
  ): UpdateVariantPayload!

  deleteProductVariant(id: UUID!): DeleteVariantPayload!
}

input CreateProductInput {
  name: String!
  slug: String
  description: String
  shortDescription: String
  status: ProductStatus
  categoryIds: [UUID!]
  collectionIds: [UUID!]

[CODE]   metadata: JSON
  attributes: [AttributeValueInput!]
}

input UpdateProductInput {
  name: String
  slug: String
  description: String
  shortDescription: String
  metadata: JSON
  categoryIds: [UUID!]
  collectionIds: [UUID!]
  attributes: [AttributeValueInput!]
}

input AttributeValueInput {
  definitionId: UUID!
  value: JSON!
}

input CreateVariantInput {
  sku: String!
  name: String!
  optionValueIds: [UUID!]!
  weight: Float
  dimensions: DimensionsInput
  prices: [PriceInput!]!
  attributes: [AttributeValueInput!]
}

input UpdateVariantInput {
  sku: String
  name: String
  weight: Float
  dimensions: DimensionsInput
  prices: [PriceInput!]
  attributes: [AttributeValueInput!]
}

input DimensionsInput {
  length: Float!
  width: Float!
  height: Float!
  unit: DimensionUnit!
}

input PriceInput {
  currencyCode: String!
  amount: Int!
  priceListId: UUID
}

# --- Payload Unions ---

union CreateProductPayload = CreateProductSuccess | ValidationError
union UpdateProductPayload = UpdateProductSuccess | ValidationError | NotFoundError
union PublishProductPayload = PublishProductSuccess | NotFoundError | ValidationError
union ArchiveProductPayload = ArchiveProductSuccess | NotFoundError
union DeleteProductPayload = DeleteProductSuccess | NotFoundError

type CreateProductSuccess {
  product: Product!
}

type UpdateProductSuccess {
  product: Product!
}

type PublishProductSuccess {
  product: Product!
}

type ArchiveProductSuccess {
  product: Product!
}

type DeleteProductSuccess {
  productId: UUID!
}

--- Cart Module ---

[CODE] type Cart {
  id: UUID!
  token: String!
  customer: Customer
  items: [CartItem!]!
  subtotal: Money!
  discountTotal: Money!
  total: Money!
  appliedCoupons: [Coupon!]!
  itemCount: Int!
  currency: Currency!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type CartItem {
  id: UUID!
  variant: ProductVariant!
  quantity: Int!
  unitPrice: Money!
  lineTotal: Money!
  metadata: JSON
}

type Coupon {
  code: String!
  discount: Discount!
}

type Discount {
  id: UUID!
  name: String!
  type: DiscountType!
  value: Int!
}

enum DiscountType {
  PERCENTAGE
  FIXED_AMOUNT
  FREE_SHIPPING
}

# --- Mutations ---

type Mutation {
  createCart(input: CreateCartInput): CreateCartPayload!

  addToCart(
    cartId: UUID!
    input: AddToCartInput!
  ): AddToCartPayload!

  updateCartItem(
    cartId: UUID!
    itemId: UUID!
    input: UpdateCartItemInput!
  ): UpdateCartItemPayload!

  removeCartItem(
    cartId: UUID!
    itemId: UUID!
  ): RemoveCartItemPayload!

  applyCoupon(
    cartId: UUID!
    code: String!
  ): ApplyCouponPayload!

  removeCoupon(
    cartId: UUID!
    code: String!
  ): RemoveCouponPayload!

  clearCart(cartId: UUID!): ClearCartPayload!
}

input CreateCartInput {
  currency: Currency
  items: [AddToCartInput!]
}

input AddToCartInput {
  variantId: UUID!
  quantity: Int!
  metadata: JSON
}

input UpdateCartItemInput {
  quantity: Int!
}

# --- Payloads ---

union CreateCartPayload = CreateCartSuccess | ValidationError
union AddToCartPayload = AddToCartSuccess | InsufficientStockError | NotFoundError | ValidationError
union UpdateCartItemPayload = UpdateCartItemSuccess | InsufficientStockError | NotFoundError | ValidationError
union ApplyCouponPayload = ApplyCouponSuccess | CouponError
union RemoveCouponPayload = RemoveCouponSuccess | NotFoundError
union RemoveCartItemPayload = RemoveCartItemSuccess | NotFoundError

[CODE] union ClearCartPayload = ClearCartSuccess | NotFoundError

type CreateCartSuccess {
  cart: Cart!
}

type AddToCartSuccess {
  cart: Cart!
}

type UpdateCartItemSuccess {
  cart: Cart!
}

type RemoveCartItemSuccess {
  cart: Cart!
}

type ApplyCouponSuccess {
  cart: Cart!
}

type RemoveCouponSuccess {
  cart: Cart!
}

type ClearCartSuccess {
  cart: Cart!
}

type CouponError implements UserError {
  message: String!
  code: String!
  path: [String!]
  reason: CouponErrorReason!
}

enum CouponErrorReason {
  INVALID
  EXPIRED
  USAGE_LIMIT_REACHED
  MINIMUM_NOT_MET
  NOT_APPLICABLE
}

# --- Query ---

type Query {
  cart(id: UUID, token: String): Cart
}

--- Checkout Module ---

[CODE] type Checkout {
  id: UUID!
  cart: Cart!
  customer: Customer
  email: Email
  shippingAddress: AddressSnapshot
  billingAddress: AddressSnapshot
  shippingMethod: ShippingMethod
  steps: [CheckoutStepState!]!
  subtotal: Money!
  shippingTotal: Money!
  taxTotal: Money!
  discountTotal: Money!
  grandTotal: Money!
  availableShippingMethods: [ShippingMethodQuote!]!
  availablePaymentMethods: [PaymentMethod!]!
  createdAt: DateTime!
  updatedAt: DateTime!
}

type CheckoutStepState {
  step: CheckoutStep!
  status: StepStatus!
  completedAt: DateTime
}

enum CheckoutStep {
  EMAIL
  SHIPPING_ADDRESS
  SHIPPING_METHOD
  PAYMENT
  REVIEW
}

enum StepStatus {
  PENDING
  COMPLETED
  SKIPPED
}

type AddressSnapshot {
  firstName: String!
  lastName: String!
  company: String
  line1: String!
  line2: String
  city: String!
  state: String
  postalCode: String!
  countryCode: String!
  phone: String
}

type ShippingMethodQuote {
  shippingMethod: ShippingMethod!
  price: Money!
  estimatedDays: IntRange
}

type IntRange {
  min: Int!
  max: Int!
}

type ShippingMethod {
  id: UUID!
  name: String!
  description: String
  carrier: String
}

type PaymentMethod {
  id: UUID!
  provider: String!
  name: String!
}

# --- Mutations ---

type Mutation {
  createCheckout(cartId: UUID!): CreateCheckoutPayload!

  setCheckoutEmail(
    checkoutId: UUID!
    email: Email!
  ): SetCheckoutEmailPayload!

  setShippingAddress(
    checkoutId: UUID!
    address: AddressInput!
  ): SetShippingAddressPayload!

  setBillingAddress(
    checkoutId: UUID!
    address: AddressInput!
    sameAsShipping: Boolean
  ): SetBillingAddressPayload!

  selectShippingMethod(
    checkoutId: UUID!
    shippingMethodId: UUID!
  ): SelectShippingMethodPayload!

  finalizeCheckout(
    checkoutId: UUID!
    paymentInput: PaymentInput!
  ): FinalizeCheckoutPayload!
}

input AddressInput {

[CODE]   firstName: String!
  lastName: String!
  company: String
  line1: String!
  line2: String
  city: String!
  state: String
  postalCode: String!
  countryCode: String!
  phone: String
}

input PaymentInput {
  providerId: UUID!
  token: String
  metadata: JSON
}

# --- Payloads ---

union CreateCheckoutPayload = CreateCheckoutSuccess | NotFoundError | ValidationError
union SetCheckoutEmailPayload = SetCheckoutEmailSuccess | NotFoundError | ValidationError
union SetShippingAddressPayload = SetShippingAddressSuccess | NotFoundError | ValidationError
union SetBillingAddressPayload = SetBillingAddressSuccess | NotFoundError | ValidationError
union SelectShippingMethodPayload = SelectShippingMethodSuccess | NotFoundError | ValidationError
union FinalizeCheckoutPayload = FinalizeCheckoutSuccess | CheckoutError

type CreateCheckoutSuccess {
  checkout: Checkout!
}

type SetCheckoutEmailSuccess {
  checkout: Checkout!
}

type SetShippingAddressSuccess {
  checkout: Checkout!
}

type SetBillingAddressSuccess {
  checkout: Checkout!
}

type SelectShippingMethodSuccess {
  checkout: Checkout!
}

type FinalizeCheckoutSuccess {
  order: Order!
  paymentIntent: PaymentIntent!
}

type CheckoutError implements UserError {
  message: String!
  code: String!
  path: [String!]
  reason: CheckoutErrorReason!
}

enum CheckoutErrorReason {
  CART_EMPTY
  INCOMPLETE_STEPS
  PAYMENT_FAILED
  INSUFFICIENT_STOCK
  PRICE_CHANGED
  SHIPPING_UNAVAILABLE
}

--- Orders Module ---

[CODE] type Order {
  id: UUID!
  number: String!
  customer: Customer
  email: Email!
  status: OrderStatus!
  shippingAddress: OrderAddressSnapshot!
  billingAddress: OrderAddressSnapshot!
  items: [OrderItem!]!
  subtotal: Money!
  shippingTotal: Money!
  taxTotal: Money!
  discountTotal: Money!
  grandTotal: Money!
  shippingMethod: String!
  statusHistory: [OrderStatusHistory!]!
  fulfillments: [Fulfillment!]!
  payments: [PaymentTransaction!]!
  refunds: [Refund!]!
  returns: [ReturnRequest!]!
  metadata: JSON
  notes: String
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum OrderStatus {
  DRAFT
  PLACED
  PAYMENT_PENDING
  PAID
  PARTIALLY_FULFILLED
  FULFILLED
  COMPLETED
  ON_HOLD
  CANCELLED
  PARTIALLY_REFUNDED
  REFUNDED
}

type OrderItem {
  id: UUID!
  variant: ProductVariant
  sku: String!
  productName: String!
  variantName: String!
  quantity: Int!
  unitPrice: Money!
  taxAmount: Money!
  discountAmount: Money!
  lineTotal: Money!
  metadata: JSON
}

type OrderAddressSnapshot {
  firstName: String!
  lastName: String!
  company: String
  line1: String!
  line2: String
  city: String!
  state: String
  postalCode: String!
  countryCode: String!
  phone: String
}

type OrderStatusHistory {
  id: UUID!
  fromStatus: OrderStatus
  toStatus: OrderStatus!
  note: String
  changedBy: String
  createdAt: DateTime!
}

type OrderConnection {
  edges: [OrderEdge!]!
  pageInfo: PageInfo!
  totalCount: Int!
}

type OrderEdge {
  node: Order!
  cursor: String!
}

type Fulfillment {
  id: UUID!
  status: FulfillmentStatus!
  items: [FulfillmentItem!]!
  shipments: [Shipment!]!
  createdAt: DateTime!
}

enum FulfillmentStatus {
  PENDING
  PROCESSING
  SHIPPED
  DELIVERED
  CANCELLED
}

type FulfillmentItem {
  id: UUID!
  orderItem: OrderItem!
  quantity: Int!
}

type Shipment {
  id: UUID!
  carrier: String!
  trackingNumber: String!
  trackingUrl: URL
  events: [TrackingEvent!]!
}

[CODE] type TrackingEvent {
  status: String!
  description: String
  location: String
  occurredAt: DateTime!
}

type PaymentTransaction {
  id: UUID!
  provider: String!
  type: PaymentTransactionType!
  status: PaymentTransactionStatus!
  amount: Money!
  createdAt: DateTime!
}

enum PaymentTransactionType {
  AUTHORIZATION
  CAPTURE
  VOID
  REFUND
}

enum PaymentTransactionStatus {
  PENDING
  SUCCESS
  FAILED
}

type PaymentIntent {
  id: UUID!
  clientSecret: String
  status: PaymentIntentStatus!
  amount: Money!
  provider: String!
}

enum PaymentIntentStatus {
  REQUIRES_PAYMENT
  PROCESSING
  SUCCEEDED
  FAILED
  CANCELLED
}

type Refund {
  id: UUID!
  amount: Money!
  reason: String
  status: RefundStatus!
  createdAt: DateTime!
}

enum RefundStatus {
  PENDING
  APPROVED
  PROCESSED
  REJECTED
}

# --- Store Queries ---

type Query {
  """Requires authenticated customer. Returns own orders only."""
  orders(
    first: Int
    after: String
    filter: OrderFilterInput
  ): OrderConnection!

  """Requires authenticated customer. Returns own order only."""
  order(id: UUID!): Order

  """Admin: query all orders with filters."""
  adminOrders(
    first: Int
    after: String
    filter: AdminOrderFilterInput
    sort: OrderSortInput
  ): OrderConnection! @requirePermission(permission: "orders:read")
}

input OrderFilterInput {
  status: OrderStatus
  createdAfter: DateTime
  createdBefore: DateTime
}

input AdminOrderFilterInput {
  status: OrderStatus
  customerId: UUID
  email: Email
  orderNumber: String
  createdAfter: DateTime
  createdBefore: DateTime
  minTotal: Int
  maxTotal: Int
}

input OrderSortInput {
  field: OrderSortField!
  direction: SortDirection!
}

enum OrderSortField {
  CREATED_AT
  UPDATED_AT
  TOTAL
  ORDER_NUMBER
}

# --- Admin Mutations ---

type Mutation {
  cancelOrder(
    id: UUID!
    reason: String

[CODE]   ): CancelOrderPayload! @requirePermission(permission: "orders:manage")

  fulfillOrder(
    id: UUID!
    input: FulfillOrderInput!
  ): FulfillOrderPayload! @requirePermission(permission: "orders:manage")

  addOrderNote(
    id: UUID!
    note: String!
  ): AddOrderNotePayload! @requirePermission(permission: "orders:manage")

  refundOrder(
    id: UUID!
    input: RefundOrderInput!
  ): RefundOrderPayload! @requirePermission(permission: "orders:manage")
}

input FulfillOrderInput {
  items: [FulfillItemInput!]!
  trackingNumber: String
  carrier: String
  notifyCustomer: Boolean
}

input FulfillItemInput {
  orderItemId: UUID!
  quantity: Int!
  warehouseId: UUID!
}

input RefundOrderInput {
  amount: Int!
  reason: String
  items: [RefundItemInput!]
}

input RefundItemInput {
  orderItemId: UUID!
  quantity: Int!
}

union CancelOrderPayload = CancelOrderSuccess | NotFoundError | OrderStateError
union FulfillOrderPayload = FulfillOrderSuccess | NotFoundError | InsufficientStockError | OrderStateError
union AddOrderNotePayload = AddOrderNoteSuccess | NotFoundError
union RefundOrderPayload = RefundOrderSuccess | NotFoundError | OrderStateError | ValidationError

type CancelOrderSuccess {
  order: Order!
}

type FulfillOrderSuccess {
  order: Order!
  fulfillment: Fulfillment!
}

type AddOrderNoteSuccess {
  order: Order!
}

type RefundOrderSuccess {
  order: Order!
  refund: Refund!
}

type OrderStateError implements UserError {
  message: String!
  code: String!
  path: [String!]
  currentStatus: OrderStatus!
  allowedTransitions: [OrderStatus!]!
}

--- Auth Module (GraphQL) ---

[CODE] type Mutation {
  registerCustomer(input: RegisterInput!): RegisterPayload!
  loginCustomer(input: LoginInput!): LoginPayload!
  refreshToken: RefreshTokenPayload!
  logoutCustomer: LogoutPayload!
  requestPasswordReset(email: Email!): RequestPasswordResetPayload!
  resetPassword(input: ResetPasswordInput!): ResetPasswordPayload!

  adminLogin(input: LoginInput!): AdminLoginPayload!
  adminRefreshToken: RefreshTokenPayload!
  adminLogout: LogoutPayload!
}

input RegisterInput {
  email: Email!
  password: String!
  firstName: String!
  lastName: String!
}

input LoginInput {
  email: Email!
  password: String!
}

input ResetPasswordInput {
  token: String!
  newPassword: String!
}

union RegisterPayload = RegisterSuccess | ValidationError
union LoginPayload = LoginSuccess | AuthenticationError
union AdminLoginPayload = AdminLoginSuccess | AuthenticationError
union RefreshTokenPayload = RefreshTokenSuccess | AuthenticationError
union RequestPasswordResetPayload = RequestPasswordResetSuccess
union ResetPasswordPayload = ResetPasswordSuccess | ValidationError | NotFoundError

type RegisterSuccess {
  customer: Customer!
  accessToken: String!
}

type LoginSuccess {
  customer: Customer!
  accessToken: String!
}

type AdminLoginSuccess {
  admin: AdminUser!
  accessToken: String!
}

type RefreshTokenSuccess {
  accessToken: String!
}

type RequestPasswordResetSuccess {
  """Always returns true to prevent user enumeration."""
  success: Boolean!
}

type ResetPasswordSuccess {
  success: Boolean!
}

type LogoutPayload {
  success: Boolean!
}

type AuthenticationError implements UserError {
  message: String!
  code: String!
  path: [String!]
}

type Customer {
  id: UUID!
  email: Email!
  firstName: String!
  lastName: String!
  phone: String
  addresses: [CustomerAddress!]!
  preferences: CustomerPreference
  orders(first: Int, after: String): OrderConnection!

[CODE]   createdAt: DateTime!
  updatedAt: DateTime!
}

type AdminUser {
  id: UUID!
  email: Email!
  firstName: String!
  lastName: String!
  roles: [Role!]!
  createdAt: DateTime!
}

type Role {
  id: UUID!
  name: String!
  permissions: [Permission!]!
}

type Permission {
  id: UUID!
  key: String!
  description: String
}

—————————————————————

========================================

11. DATABASE SCHEMA / ERD

========================================

All tables include the cross-cutting columns unless noted otherwise:

- Column: `id` | Type: `UUID v7` | Notes: Primary key, time-sortable
- Column: `created_at` | Type: `TIMESTAMPTZ` | Notes: Default `now()`, immutable
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Notes: Default `now()`, updated via trigger

Soft-deletable entities additionally include deleted_at TIMESTAMPTZ NULL.

All monetary values are stored as INTEGER (minor units / cents). All timestamps are TIMESTAMPTZ (UTC).

—————————————————————

--- Auth Module ---

>> `customers`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `email` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `password_hash` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `first_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `last_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `phone` | Type: `VARCHAR(50)` | Constraints: NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'ACTIVE'` (`ACTIVE`, `DISABLED`, `BANNED`)
- Column: `email_verified_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL (soft delete)

Indexes: UNIQUE(email) WHERE deleted_at IS NULL, idx_customers_status, idx_customers_created_at.

>> `customer_sessions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NOT NULL
- Column: `refresh_token` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `device_info` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `ip_address` | Type: `INET` | Constraints: NULL
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `revoked_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(refresh_token), idx_sessions_customer_id, idx_sessions_expires_at.

Relationships: customer_sessions.customer_id → customers.id (N:1).

>> `password_reset_tokens`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NOT NULL
- Column: `token_hash` | Type: `VARCHAR(64)` | Constraints: UNIQUE, NOT NULL
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `used_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(token_hash), idx_prt_customer_id.

>> `admin_users`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `email` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `password_hash` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `first_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `last_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'ACTIVE'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(email) WHERE deleted_at IS NULL.

>> `roles`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(50)` | Constraints: UNIQUE, NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `permissions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `key` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `role_permissions`

- Column: `role_id` | Type: `UUID` | Constraints: FK → `roles.id`, NOT NULL
- Column: `permission_id` | Type: `UUID` | Constraints: FK → `permissions.id`, NOT NULL

PK: (role_id, permission_id). M:N join table.

>> `admin_user_roles`

- Column: `admin_user_id` | Type: `UUID` | Constraints: FK → `admin_users.id`, NOT NULL
- Column: `role_id` | Type: `UUID` | Constraints: FK → `roles.id`, NOT NULL

PK: (admin_user_id, role_id). M:N join table.

>> `admin_sessions`

Same structure as customer_sessions but with admin_user_id FK → admin_users.id.

—————————————————————

--- Customer Profile Module ---

>> `customer_addresses`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NOT NULL
- Column: `label` | Type: `VARCHAR(50)` | Constraints: NULL (e.g., "Home", "Work")
- Column: `first_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `last_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `company` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `line1` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `line2` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `city` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `state` | Type: `VARCHAR(100)` | Constraints: NULL
- Column: `postal_code` | Type: `VARCHAR(20)` | Constraints: NOT NULL
- Column: `country_code` | Type: `CHAR(2)` | Constraints: NOT NULL
- Column: `phone` | Type: `VARCHAR(50)` | Constraints: NULL
- Column: `is_default_shipping` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `is_default_billing` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: idx_ca_customer_id, idx_ca_country_code.

Relationships: customer_addresses.customer_id → customers.id (N:1).

>> `customer_preferences`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, UNIQUE, NOT NULL
- Column: `locale` | Type: `VARCHAR(10)` | Constraints: DEFAULT `'en'`
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: DEFAULT `'USD'`
- Column: `marketing_opt_in` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `preferences_json` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Relationships: customer_preferences.customer_id → customers.id (1:1).

—————————————————————

--- Catalog Module ---

>> `products`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `slug` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `short_description` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'DRAFT'`
- Column: `meta_title` | Type: `VARCHAR(60)` | Constraints: NULL (SEO; fallback: name)
- Column: `meta_description` | Type: `VARCHAR(160)` | Constraints: NULL (SEO; fallback: truncated description)
- Column: `og_image_url` | Type: `VARCHAR(2048)` | Constraints: NULL (SEO; fallback: primary media asset)
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(slug) WHERE deleted_at IS NULL, idx_products_status, idx_products_created_at, GIN(metadata).

>> `product_variants`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NOT NULL
- Column: `sku` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `weight` | Type: `DECIMAL(10,3)` | Constraints: NULL (grams)
- Column: `length` | Type: `DECIMAL(10,2)` | Constraints: NULL
- Column: `width` | Type: `DECIMAL(10,2)` | Constraints: NULL
- Column: `height` | Type: `DECIMAL(10,2)` | Constraints: NULL
- Column: `dimension_unit` | Type: `VARCHAR(5)` | Constraints: NULL
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(sku) WHERE deleted_at IS NULL, idx_pv_product_id, idx_pv_position.

Relationships: product_variants.product_id → products.id (N:1).

>> `categories`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `slug` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `parent_id` | Type: `UUID` | Constraints: FK → `categories.id`, NULL
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `meta_title` | Type: `VARCHAR(60)` | Constraints: NULL (SEO; fallback: name)
- Column: `meta_description` | Type: `VARCHAR(160)` | Constraints: NULL (SEO; fallback: truncated description)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(slug) WHERE deleted_at IS NULL, idx_categories_parent_id.

Relationships: Self-referencing categories.parent_id → categories.id (N:1 tree).

>> `product_categories`

- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NOT NULL
- Column: `category_id` | Type: `UUID` | Constraints: FK → `categories.id`, NOT NULL
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`

PK: (product_id, category_id). M:N join table.

>> `collections`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `slug` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `meta_title` | Type: `VARCHAR(60)` | Constraints: NULL (SEO; fallback: name)
- Column: `meta_description` | Type: `VARCHAR(160)` | Constraints: NULL (SEO; fallback: truncated description)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(slug) WHERE deleted_at IS NULL.

>> `product_collections`

- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NOT NULL
- Column: `collection_id` | Type: `UUID` | Constraints: FK → `collections.id`, NOT NULL
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`

PK: (product_id, collection_id). M:N join table.

>> `media_assets`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NULL
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NULL
- Column: `url` | Type: `VARCHAR(2048)` | Constraints: NOT NULL
- Column: `alt_text` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `mime_type` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `width` | Type: `INTEGER` | Constraints: NULL
- Column: `height` | Type: `INTEGER` | Constraints: NULL
- Column: `file_size` | Type: `INTEGER` | Constraints: NULL (bytes)
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ma_product_id, idx_ma_variant_id.

Relationships: media_assets.product_id → products.id (N:1), media_assets.variant_id → product_variants.id (N:1). One of the two FKs is set.

>> `option_definitions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NOT NULL
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL (e.g., "Size", "Color")
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_od_product_id, UNIQUE(product_id, name).

>> `option_values`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `option_definition_id` | Type: `UUID` | Constraints: FK → `option_definitions.id`, NOT NULL
- Column: `label` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `value` | Type: `VARCHAR(100)` | Constraints: NOT NULL (canonical: "red", "xl")
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ov_definition_id, UNIQUE(option_definition_id, value).

>> `variant_option_values`

- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NOT NULL
- Column: `option_value_id` | Type: `UUID` | Constraints: FK → `option_values.id`, NOT NULL

PK: (variant_id, option_value_id). M:N join linking variants to their selected option values.

—————————————————————

--- Attributes Module ---

>> `attribute_definitions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `slug` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL
- Column: `type` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`TEXT`, `NUMBER`, `BOOLEAN`, `SELECT`, `MULTI_SELECT`, `DATE`, `COLOR`)
- Column: `is_filterable` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `is_visible` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(slug), idx_ad_type.

>> `attribute_options`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `attribute_definition_id` | Type: `UUID` | Constraints: FK → `attribute_definitions.id`, NOT NULL
- Column: `label` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `value` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `position` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ao_definition_id, UNIQUE(attribute_definition_id, value).

>> `product_attribute_values`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `product_id` | Type: `UUID` | Constraints: FK → `products.id`, NOT NULL
- Column: `attribute_definition_id` | Type: `UUID` | Constraints: FK → `attribute_definitions.id`, NOT NULL
- Column: `value` | Type: `JSONB` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(product_id, attribute_definition_id), GIN(value).

>> `variant_attribute_values`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NOT NULL
- Column: `attribute_definition_id` | Type: `UUID` | Constraints: FK → `attribute_definitions.id`, NOT NULL
- Column: `value` | Type: `JSONB` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(variant_id, attribute_definition_id), GIN(value).

—————————————————————

--- Pricing Module ---

>> `currencies`

- Column: `code` | Type: `VARCHAR(3)` | Constraints: PK (e.g., `USD`, `EUR`)
- Column: `name` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `symbol` | Type: `VARCHAR(5)` | Constraints: NOT NULL
- Column: `decimal_places` | Type: `SMALLINT` | Constraints: NOT NULL, DEFAULT `2`
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Note: currencies uses code as PK (natural key), not UUID.

>> `price_lists`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: FK → `currencies.code`, NOT NULL
- Column: `is_default` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `priority` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `starts_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `ends_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_pl_currency_code, idx_pl_is_default.

>> `variant_prices`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NOT NULL
- Column: `price_list_id` | Type: `UUID` | Constraints: FK → `price_lists.id`, NOT NULL
- Column: `amount` | Type: `INTEGER` | Constraints: NOT NULL (cents)
- Column: `compare_at_amount` | Type: `INTEGER` | Constraints: NULL (original price for sale display)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(variant_id, price_list_id), idx_vp_variant_id.

>> `tax_categories`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL (e.g., "Standard", "Reduced", "Digital")
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `is_default` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `tax_zones`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `country_codes` | Type: `VARCHAR(2)[]` | Constraints: NOT NULL (Postgres array)
- Column: `state_codes` | Type: `VARCHAR(10)[]` | Constraints: NULL
- Column: `postal_code_pattern` | Type: `VARCHAR(255)` | Constraints: NULL (regex)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: GIN(country_codes).

>> `tax_rates`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `tax_category_id` | Type: `UUID` | Constraints: FK → `tax_categories.id`, NOT NULL
- Column: `tax_zone_id` | Type: `UUID` | Constraints: FK → `tax_zones.id`, NOT NULL
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `rate` | Type: `DECIMAL(6,4)` | Constraints: NOT NULL (e.g., 0.0825 = 8.25%)
- Column: `is_compound` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `priority` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(tax_category_id, tax_zone_id), idx_tr_tax_zone_id.

>> `discounts`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `type` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PERCENTAGE`, `FIXED_AMOUNT`, `FREE_SHIPPING`)
- Column: `value` | Type: `INTEGER` | Constraints: NOT NULL (percentage in basis points or amount in cents)
- Column: `scope` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`ORDER`, `PRODUCT`, `SHIPPING`)
- Column: `min_order_amount` | Type: `INTEGER` | Constraints: NULL
- Column: `max_discount_amount` | Type: `INTEGER` | Constraints: NULL
- Column: `usage_limit` | Type: `INTEGER` | Constraints: NULL
- Column: `usage_count` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `starts_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `ends_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: idx_discounts_is_active, idx_discounts_starts_at_ends_at.

>> `coupons`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `discount_id` | Type: `UUID` | Constraints: FK → `discounts.id`, NOT NULL
- Column: `code` | Type: `VARCHAR(50)` | Constraints: UNIQUE, NOT NULL
- Column: `usage_limit` | Type: `INTEGER` | Constraints: NULL
- Column: `usage_count` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `usage_limit_per_customer` | Type: `INTEGER` | Constraints: NULL
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(code), idx_coupons_discount_id.

Relationships: coupons.discount_id → discounts.id (N:1).

—————————————————————

--- Inventory Module ---

>> `warehouses`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `code` | Type: `VARCHAR(50)` | Constraints: UNIQUE, NOT NULL
- Column: `address_line1` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `address_line2` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `city` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `state` | Type: `VARCHAR(100)` | Constraints: NULL
- Column: `postal_code` | Type: `VARCHAR(20)` | Constraints: NOT NULL
- Column: `country_code` | Type: `CHAR(2)` | Constraints: NOT NULL
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `priority` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `inventory_items`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, UNIQUE, NOT NULL
- Column: `track_inventory` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `allow_backorder` | Type: `BOOLEAN` | Constraints: DEFAULT `false`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Relationships: inventory_items.variant_id → product_variants.id (1:1).

>> `stock_levels`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `inventory_item_id` | Type: `UUID` | Constraints: FK → `inventory_items.id`, NOT NULL
- Column: `warehouse_id` | Type: `UUID` | Constraints: FK → `warehouses.id`, NOT NULL
- Column: `on_hand` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `reserved` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `available` | Type: `INTEGER` | Constraints: GENERATED ALWAYS AS (`on_hand` - `reserved`) STORED
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(inventory_item_id, warehouse_id), idx_sl_warehouse_id, idx_sl_available.

Constraints: CHECK(reserved >= 0), CHECK(on_hand >= 0).

>> `inventory_reservations`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `stock_level_id` | Type: `UUID` | Constraints: FK → `stock_levels.id`, NOT NULL
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NULL
- Column: `checkout_id` | Type: `UUID` | Constraints: NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `CONFIRMED`, `RELEASED`, `EXPIRED`)
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ir_stock_level_id, idx_ir_status, idx_ir_expires_at.

>> `inventory_movements`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `stock_level_id` | Type: `UUID` | Constraints: FK → `stock_levels.id`, NOT NULL
- Column: `type` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`RECEIPT`, `SALE`, `RETURN`, `ADJUSTMENT`, `TRANSFER`)
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL (positive = increase, negative = decrease)
- Column: `reference_type` | Type: `VARCHAR(50)` | Constraints: NULL (e.g., `ORDER`, `RETURN`, `MANUAL`)
- Column: `reference_id` | Type: `UUID` | Constraints: NULL
- Column: `note` | Type: `TEXT` | Constraints: NULL
- Column: `created_by` | Type: `UUID` | Constraints: NULL (admin user)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_im_stock_level_id, idx_im_type, idx_im_created_at, idx_im_reference.

Note: inventory_movements is an append-only audit log. No updates or deletes.

—————————————————————

--- Cart Module ---

>> `carts`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `token` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: FK → `currencies.code`, NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'ACTIVE'` (`ACTIVE`, `MERGED`, `CONVERTED`, `EXPIRED`, `ABANDONED`)
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NULL (guest carts expire after 30 days)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(token), idx_carts_customer_id, idx_carts_expires_at, idx_carts_status. Partial unique index: UNIQUE(customer_id) WHERE status = 'ACTIVE' (enforces single active cart per customer).

>> `cart_items`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `cart_id` | Type: `UUID` | Constraints: FK → `carts.id`, NOT NULL (CASCADE DELETE)
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NOT NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL, CHECK > 0
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(cart_id, variant_id), idx_ci_variant_id.

Relationships: cart_items.cart_id → carts.id (N:1, CASCADE).

>> `cart_coupons`

- Column: `cart_id` | Type: `UUID` | Constraints: FK → `carts.id`, NOT NULL (CASCADE DELETE)
- Column: `coupon_id` | Type: `UUID` | Constraints: FK → `coupons.id`, NOT NULL

PK: (cart_id, coupon_id).

—————————————————————

--- Checkout Module ---

>> `checkouts`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `cart_id` | Type: `UUID` | Constraints: FK → `carts.id`, NOT NULL
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NULL
- Column: `email` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `shipping_address_id` | Type: `UUID` | Constraints: FK → `address_snapshots.id`, NULL
- Column: `billing_address_id` | Type: `UUID` | Constraints: FK → `address_snapshots.id`, NULL
- Column: `shipping_method_id` | Type: `UUID` | Constraints: FK → `shipping_methods.id`, NULL
- Column: `subtotal` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `shipping_total` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `tax_total` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `discount_total` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `grand_total` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(30)` | Constraints: NOT NULL, DEFAULT `'CREATED'` (`CREATED`, `CART_ATTACHED`, `ADDRESS_SET`, `SHIPPING_SELECTED`, `TOTALS_FINALIZED`, `PAYMENT_INITIATED`, `COMPLETED`, `EXPIRED`, `ABANDONED`)
- Column: `completed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_checkouts_cart_id, idx_checkouts_customer_id, idx_checkouts_expires_at, idx_checkouts_status.

>> `checkout_step_states`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `checkout_id` | Type: `UUID` | Constraints: FK → `checkouts.id`, NOT NULL (CASCADE DELETE)
- Column: `step` | Type: `VARCHAR(30)` | Constraints: NOT NULL (`EMAIL`, `SHIPPING_ADDRESS`, `SHIPPING_METHOD`, `PAYMENT`, `REVIEW`)
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `COMPLETED`, `SKIPPED`)
- Column: `completed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(checkout_id, step).

>> `address_snapshots`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `first_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `last_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `company` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `line1` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `line2` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `city` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `state` | Type: `VARCHAR(100)` | Constraints: NULL
- Column: `postal_code` | Type: `VARCHAR(20)` | Constraints: NOT NULL
- Column: `country_code` | Type: `CHAR(2)` | Constraints: NOT NULL
- Column: `phone` | Type: `VARCHAR(50)` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Note: Snapshots are immutable records. They capture the address at the time of checkout and are never modified.

—————————————————————

--- Orders Module ---

>> `orders`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `number` | Type: `VARCHAR(20)` | Constraints: UNIQUE, NOT NULL (e.g., `ORD-20240101-XXXX`)
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NULL (guest orders)
- Column: `email` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(30)` | Constraints: NOT NULL, DEFAULT `'DRAFT'` (`DRAFT`, `PLACED`, `PAYMENT_PENDING`, `PAID`, `PARTIALLY_FULFILLED`, `FULFILLED`, `COMPLETED`, `ON_HOLD`, `CANCELLED`, `PARTIALLY_REFUNDED`, `REFUNDED`)
- Column: `shipping_address_id` | Type: `UUID` | Constraints: FK → `order_address_snapshots.id`, NOT NULL
- Column: `billing_address_id` | Type: `UUID` | Constraints: FK → `order_address_snapshots.id`, NOT NULL
- Column: `shipping_method_name` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `subtotal` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `shipping_total` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `tax_total` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `discount_total` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `grand_total` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `notes` | Type: `TEXT` | Constraints: NULL
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `placed_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `cancelled_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(number), idx_orders_customer_id, idx_orders_status, idx_orders_email, idx_orders_placed_at, idx_orders_created_at.

>> `order_items`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NULL (preserved if variant deleted)
- Column: `sku` | Type: `VARCHAR(100)` | Constraints: NOT NULL (snapshot)
- Column: `product_name` | Type: `VARCHAR(255)` | Constraints: NOT NULL (snapshot)
- Column: `variant_name` | Type: `VARCHAR(255)` | Constraints: NOT NULL (snapshot)
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `unit_price` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `tax_amount` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `discount_amount` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `line_total` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_oi_order_id, idx_oi_variant_id.

>> `order_address_snapshots`

Same structure as address_snapshots. Separate table to preserve immutable order data independently of checkout lifecycle.

>> `order_status_history`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `from_status` | Type: `VARCHAR(30)` | Constraints: NULL (NULL for initial status)
- Column: `to_status` | Type: `VARCHAR(30)` | Constraints: NOT NULL
- Column: `note` | Type: `TEXT` | Constraints: NULL
- Column: `changed_by` | Type: `UUID` | Constraints: NULL (admin user ID, NULL for system)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_osh_order_id, idx_osh_created_at.

Note: Append-only audit log. No updates or deletes.

—————————————————————

--- Payments Module ---

>> `payment_provider_configs`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `provider` | Type: `VARCHAR(50)` | Constraints: UNIQUE, NOT NULL (e.g., `stripe`, `paypal`)
- Column: `display_name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `config_encrypted` | Type: `BYTEA` | Constraints: NOT NULL (AES-256-GCM encrypted JSON)
- Column: `supported_currencies` | Type: `VARCHAR(3)[]` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `payment_intents`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `provider` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `external_id` | Type: `VARCHAR(255)` | Constraints: NULL (provider's reference)
- Column: `status` | Type: `VARCHAR(30)` | Constraints: NOT NULL (`REQUIRES_PAYMENT`, `PROCESSING`, `SUCCEEDED`, `FAILED`, `CANCELLED`)
- Column: `amount` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `client_secret` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `metadata` | Type: `JSONB` | Constraints: DEFAULT `'{}'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_pi_order_id, idx_pi_external_id, idx_pi_status.

>> `payment_transactions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `payment_intent_id` | Type: `UUID` | Constraints: FK → `payment_intents.id`, NOT NULL
- Column: `type` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`AUTHORIZATION`, `CAPTURE`, `VOID`, `REFUND`)
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `SUCCESS`, `FAILED`)
- Column: `amount` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `external_id` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `raw_response` | Type: `JSONB` | Constraints: NULL
- Column: `error_message` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_pt_payment_intent_id, idx_pt_type, idx_pt_status, idx_pt_created_at.

>> `refunds`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `payment_transaction_id` | Type: `UUID` | Constraints: FK → `payment_transactions.id`, NULL
- Column: `amount` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `reason` | Type: `TEXT` | Constraints: NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `APPROVED`, `PROCESSED`, `REJECTED`)
- Column: `processed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_refunds_order_id, idx_refunds_status.

>> `payment_webhook_log`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `provider` | Type: `VARCHAR(50)` | Constraints: NOT NULL (e.g., `stripe`, `paypal`)
- Column: `provider_event_id` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL (provider's unique event/webhook ID for deduplication)
- Column: `event_type` | Type: `VARCHAR(100)` | Constraints: NOT NULL (e.g., `payment_intent.succeeded`)
- Column: `payload` | Type: `JSONB` | Constraints: NOT NULL (raw webhook payload)
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'RECEIVED'` (`RECEIVED`, `PROCESSED`, `FAILED`, `IGNORED`)
- Column: `payment_intent_id` | Type: `UUID` | Constraints: FK → `payment_intents.id`, NULL
- Column: `error_message` | Type: `TEXT` | Constraints: NULL
- Column: `processed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(provider_event_id), idx_pwl_provider, idx_pwl_status, idx_pwl_created_at.

Note: The UNIQUE constraint on provider_event_id ensures idempotent webhook processing. Duplicate deliveries are detected by INSERT conflict and return 200 OK without reprocessing.

>> `idempotency_keys`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `key` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL (client-provided Idempotency-Key header value)
- Column: `method` | Type: `VARCHAR(50)` | Constraints: NOT NULL (e.g., `placeOrder`, `createPaymentIntent`, `refundOrder`)
- Column: `request_hash` | Type: `VARCHAR(64)` | Constraints: NOT NULL (SHA-256 of request body to detect mismatched reuse)
- Column: `response_status` | Type: `SMALLINT` | Constraints: NULL (cached HTTP status code)
- Column: `response_body` | Type: `JSONB` | Constraints: NULL (cached response for replay)
- Column: `user_id` | Type: `UUID` | Constraints: NULL (customer or admin user who made the request)
- Column: `expires_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL (keys expire after 24 hours)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(key), idx_ik_expires_at, idx_ik_user_id.

Note: Used for place order, create payment intent, and refund operations. On duplicate key with matching request_hash, the cached response is replayed. On duplicate key with different request_hash, a 422 Unprocessable Entity is returned. Expired keys are cleaned up by a daily BullMQ job.

—————————————————————

--- Shipping Module ---

>> `shipping_zones`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `country_codes` | Type: `VARCHAR(2)[]` | Constraints: NOT NULL
- Column: `state_codes` | Type: `VARCHAR(10)[]` | Constraints: NULL
- Column: `postal_code_patterns` | Type: `VARCHAR(255)[]` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: GIN(country_codes).

>> `shipping_methods`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `name` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `carrier` | Type: `VARCHAR(50)` | Constraints: NULL
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `min_delivery_days` | Type: `INTEGER` | Constraints: NULL
- Column: `max_delivery_days` | Type: `INTEGER` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `shipping_rates`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `shipping_method_id` | Type: `UUID` | Constraints: FK → `shipping_methods.id`, NOT NULL
- Column: `shipping_zone_id` | Type: `UUID` | Constraints: FK → `shipping_zones.id`, NOT NULL
- Column: `min_order_amount` | Type: `INTEGER` | Constraints: NULL
- Column: `max_order_amount` | Type: `INTEGER` | Constraints: NULL
- Column: `min_weight` | Type: `DECIMAL(10,3)` | Constraints: NULL
- Column: `max_weight` | Type: `DECIMAL(10,3)` | Constraints: NULL
- Column: `price` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `currency_code` | Type: `VARCHAR(3)` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_sr_method_id, idx_sr_zone_id, UNIQUE(shipping_method_id, shipping_zone_id, min_order_amount, min_weight).

>> `fulfillments`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`)
- Column: `warehouse_id` | Type: `UUID` | Constraints: FK → `warehouses.id`, NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_fulfillments_order_id, idx_fulfillments_status.

>> `fulfillment_items`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `fulfillment_id` | Type: `UUID` | Constraints: FK → `fulfillments.id`, NOT NULL
- Column: `order_item_id` | Type: `UUID` | Constraints: FK → `order_items.id`, NOT NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_fi_fulfillment_id, UNIQUE(fulfillment_id, order_item_id).

>> `shipments`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `fulfillment_id` | Type: `UUID` | Constraints: FK → `fulfillments.id`, NOT NULL
- Column: `carrier` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `tracking_number` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `tracking_url` | Type: `VARCHAR(2048)` | Constraints: NULL
- Column: `shipped_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `delivered_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_shipments_fulfillment_id, idx_shipments_tracking_number.

>> `tracking_events`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `shipment_id` | Type: `UUID` | Constraints: FK → `shipments.id`, NOT NULL
- Column: `status` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `location` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `occurred_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `raw_payload` | Type: `JSONB` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_te_shipment_id, idx_te_occurred_at.

—————————————————————

--- Returns Module ---

>> `return_requests`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NOT NULL
- Column: `customer_id` | Type: `UUID` | Constraints: FK → `customers.id`, NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `APPROVED`, `REJECTED`, `RECEIVED`, `COMPLETED`, `CANCELLED`)
- Column: `reason` | Type: `TEXT` | Constraints: NOT NULL
- Column: `admin_notes` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_rr_order_id, idx_rr_customer_id, idx_rr_status.

>> `return_items`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `return_request_id` | Type: `UUID` | Constraints: FK → `return_requests.id`, NOT NULL
- Column: `order_item_id` | Type: `UUID` | Constraints: FK → `order_items.id`, NOT NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `reason` | Type: `VARCHAR(50)` | Constraints: NOT NULL (`DEFECTIVE`, `WRONG_ITEM`, `NOT_AS_DESCRIBED`, `CHANGED_MIND`, `OTHER`)
- Column: `condition` | Type: `VARCHAR(20)` | Constraints: NULL (`NEW`, `OPENED`, `DAMAGED`)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ri_return_request_id.

>> `return_shipments`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `return_request_id` | Type: `UUID` | Constraints: FK → `return_requests.id`, NOT NULL
- Column: `carrier` | Type: `VARCHAR(50)` | Constraints: NULL
- Column: `tracking_number` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `label_url` | Type: `VARCHAR(2048)` | Constraints: NULL
- Column: `shipped_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `received_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_rs_return_request_id.

>> `restocks`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `return_item_id` | Type: `UUID` | Constraints: FK → `return_items.id`, NOT NULL
- Column: `warehouse_id` | Type: `UUID` | Constraints: FK → `warehouses.id`, NOT NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

>> `exchanges`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `return_request_id` | Type: `UUID` | Constraints: FK → `return_requests.id`, NOT NULL
- Column: `new_order_id` | Type: `UUID` | Constraints: FK → `orders.id`, NULL
- Column: `new_variant_id` | Type: `UUID` | Constraints: FK → `product_variants.id`, NOT NULL
- Column: `quantity` | Type: `INTEGER` | Constraints: NOT NULL
- Column: `price_difference` | Type: `INTEGER` | Constraints: NOT NULL, DEFAULT `0`
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `PROCESSING`, `COMPLETED`, `CANCELLED`)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_exchanges_return_request_id, idx_exchanges_new_order_id.

—————————————————————

--- Events Module ---

>> `event_outbox`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `aggregate_type` | Type: `VARCHAR(50)` | Constraints: NOT NULL (e.g., `order`, `product`)
- Column: `aggregate_id` | Type: `UUID` | Constraints: NOT NULL
- Column: `event_type` | Type: `VARCHAR(100)` | Constraints: NOT NULL (e.g., `order.placed`, `product.published`)
- Column: `payload` | Type: `JSONB` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL, DEFAULT `'PENDING'` (`PENDING`, `PUBLISHED`, `FAILED`)
- Column: `attempts` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `last_attempted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `published_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_eo_status, idx_eo_event_type, idx_eo_created_at, idx_eo_aggregate(aggregate_type, aggregate_id).

Note: Processed via polling or CDC. Transactional outbox pattern guarantees at-least-once delivery.

>> `webhook_subscriptions`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `url` | Type: `VARCHAR(2048)` | Constraints: NOT NULL
- Column: `event_types` | Type: `VARCHAR(100)[]` | Constraints: NOT NULL
- Column: `secret_encrypted` | Type: `BYTEA` | Constraints: NOT NULL (HMAC signing secret)
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `description` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: GIN(event_types), idx_ws_is_active.

>> `webhook_deliveries`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `webhook_subscription_id` | Type: `UUID` | Constraints: FK → `webhook_subscriptions.id`, NOT NULL
- Column: `event_outbox_id` | Type: `UUID` | Constraints: FK → `event_outbox.id`, NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `SUCCESS`, `FAILED`)
- Column: `http_status_code` | Type: `SMALLINT` | Constraints: NULL
- Column: `request_body` | Type: `JSONB` | Constraints: NOT NULL
- Column: `response_body` | Type: `TEXT` | Constraints: NULL
- Column: `attempts` | Type: `INTEGER` | Constraints: DEFAULT `0`
- Column: `next_retry_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `completed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_wd_subscription_id, idx_wd_status, idx_wd_next_retry_at.

>> `event_logs`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `event_type` | Type: `VARCHAR(100)` | Constraints: NOT NULL
- Column: `aggregate_type` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `aggregate_id` | Type: `UUID` | Constraints: NOT NULL
- Column: `actor_type` | Type: `VARCHAR(20)` | Constraints: NULL (`CUSTOMER`, `ADMIN`, `SYSTEM`)
- Column: `actor_id` | Type: `UUID` | Constraints: NULL
- Column: `payload` | Type: `JSONB` | Constraints: NOT NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_el_event_type, idx_el_aggregate(aggregate_type, aggregate_id), idx_el_created_at, idx_el_actor.

Note: Append-only. Partitioned by created_at (monthly) for efficient time-range queries and retention.

—————————————————————

--- Notifications Module ---

>> `notification_templates`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `slug` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL (e.g., `order-confirmation`, `password-reset`)
- Column: `channel` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`EMAIL`, `SMS`, `PUSH`)
- Column: `subject_template` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `body_template` | Type: `TEXT` | Constraints: NOT NULL (Handlebars / Liquid)
- Column: `locale` | Type: `VARCHAR(10)` | Constraints: NOT NULL, DEFAULT `'en'`
- Column: `is_active` | Type: `BOOLEAN` | Constraints: DEFAULT `true`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(slug, channel, locale).

>> `notification_messages`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `template_id` | Type: `UUID` | Constraints: FK → `notification_templates.id`, NULL
- Column: `channel` | Type: `VARCHAR(20)` | Constraints: NOT NULL
- Column: `recipient` | Type: `VARCHAR(255)` | Constraints: NOT NULL (email, phone, device token)
- Column: `subject` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `body` | Type: `TEXT` | Constraints: NOT NULL (rendered)
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `SENT`, `DELIVERED`, `FAILED`, `BOUNCED`)
- Column: `context` | Type: `JSONB` | Constraints: NULL (template variables used)
- Column: `sent_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_nm_status, idx_nm_channel, idx_nm_recipient, idx_nm_created_at.

>> `notification_logs`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `notification_message_id` | Type: `UUID` | Constraints: FK → `notification_messages.id`, NOT NULL
- Column: `event` | Type: `VARCHAR(50)` | Constraints: NOT NULL (`QUEUED`, `SENT`, `DELIVERED`, `OPENED`, `CLICKED`, `BOUNCED`, `FAILED`)
- Column: `provider_response` | Type: `JSONB` | Constraints: NULL
- Column: `error_message` | Type: `TEXT` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_nl_message_id, idx_nl_event, idx_nl_created_at.

—————————————————————

--- Search Module ---

>> `search_documents`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `entity_type` | Type: `VARCHAR(50)` | Constraints: NOT NULL (`PRODUCT`, `CATEGORY`, `COLLECTION`)
- Column: `entity_id` | Type: `UUID` | Constraints: NOT NULL
- Column: `title` | Type: `VARCHAR(500)` | Constraints: NOT NULL
- Column: `body` | Type: `TEXT` | Constraints: NULL
- Column: `search_vector` | Type: `TSVECTOR` | Constraints: NOT NULL
- Column: `facets` | Type: `JSONB` | Constraints: NULL (pre-computed facet data)
- Column: `sort_data` | Type: `JSONB` | Constraints: NULL (pre-computed sort values)
- Column: `locale` | Type: `VARCHAR(10)` | Constraints: NOT NULL, DEFAULT `'en'`
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: GIN(search_vector), UNIQUE(entity_type, entity_id, locale), GIN(facets).

Note: This table serves as a search-optimized read model. If an external search engine (Meilisearch, Elasticsearch) is used, this table acts as the sync source.

>> `index_jobs`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `entity_type` | Type: `VARCHAR(50)` | Constraints: NOT NULL
- Column: `entity_id` | Type: `UUID` | Constraints: NULL (NULL = full reindex)
- Column: `action` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`INDEX`, `DELETE`, `REINDEX_ALL`)
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`)
- Column: `error_message` | Type: `TEXT` | Constraints: NULL
- Column: `started_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `completed_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: idx_ij_status, idx_ij_entity(entity_type, entity_id), idx_ij_created_at.

—————————————————————

--- Store Settings Module ---

>> `store_settings`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `key` | Type: `VARCHAR(100)` | Constraints: UNIQUE, NOT NULL
- Column: `value` | Type: `JSONB` | Constraints: NOT NULL
- Column: `group` | Type: `VARCHAR(50)` | Constraints: NOT NULL (e.g., `general`, `checkout`, `tax`, `shipping`)
- Column: `is_public` | Type: `BOOLEAN` | Constraints: DEFAULT `false` (exposed to storefront if true)
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL

Indexes: UNIQUE(key), idx_ss_group, idx_ss_is_public.

>> `content_pages`

- Column: `id` | Type: `UUID` | Constraints: PK
- Column: `slug` | Type: `VARCHAR(255)` | Constraints: UNIQUE, NOT NULL
- Column: `title` | Type: `VARCHAR(255)` | Constraints: NOT NULL
- Column: `body` | Type: `TEXT` | Constraints: NOT NULL
- Column: `status` | Type: `VARCHAR(20)` | Constraints: NOT NULL (`DRAFT`, `PUBLISHED`, `ARCHIVED`)
- Column: `seo_title` | Type: `VARCHAR(255)` | Constraints: NULL
- Column: `seo_description` | Type: `VARCHAR(500)` | Constraints: NULL
- Column: `published_at` | Type: `TIMESTAMPTZ` | Constraints: NULL
- Column: `created_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `updated_at` | Type: `TIMESTAMPTZ` | Constraints: NOT NULL
- Column: `deleted_at` | Type: `TIMESTAMPTZ` | Constraints: NULL

Indexes: UNIQUE(slug) WHERE deleted_at IS NULL, idx_cp_status, idx_cp_published_at.

—————————————————————

--- Entity Relationship Summary ---

[CODE] customers 1──N customer_addresses
customers 1──1 customer_preferences
customers 1──N customer_sessions
customers 1──N orders
customers 1──N carts
customers 1──N return_requests

admin_users M──N roles (via admin_user_roles)
roles M──N permissions (via role_permissions)
admin_users 1──N admin_sessions

products 1──N product_variants
products M──N categories (via product_categories)
products M──N collections (via product_collections)
products 1──N media_assets
products 1──N product_attribute_values
products 1──N option_definitions

product_variants 1──N variant_prices
product_variants M──N option_values (via variant_option_values)
product_variants 1──N variant_attribute_values
product_variants 1──1 inventory_items

option_definitions 1──N option_values

attribute_definitions 1──N attribute_options
attribute_definitions 1──N product_attribute_values
attribute_definitions 1──N variant_attribute_values

price_lists 1──N variant_prices
currencies 1──N price_lists

tax_categories 1──N tax_rates
tax_zones 1──N tax_rates

discounts 1──N coupons

inventory_items 1──N stock_levels
warehouses 1──N stock_levels
stock_levels 1──N inventory_reservations
stock_levels 1──N inventory_movements

carts 1──N cart_items
carts M──N coupons (via cart_coupons)
carts 1──N checkouts

checkouts 1──N checkout_step_states
checkouts N──1 address_snapshots (shipping)
checkouts N──1 address_snapshots (billing)

orders 1──N order_items
orders 1──N order_status_history
orders 1──N fulfillments
orders 1──N payment_intents
orders 1──N refunds
orders 1──N return_requests
orders N──1 order_address_snapshots (shipping)
orders N──1 order_address_snapshots (billing)

payment_intents 1──N payment_transactions
payment_intents 1──N payment_webhook_log

fulfillments 1──N fulfillment_items
fulfillments 1──N shipments
shipments 1──N tracking_events

return_requests 1──N return_items
return_requests 1──N return_shipments
return_requests 1──N exchanges

[CODE] return_items 1──N restocks

event_outbox 1──N webhook_deliveries
webhook_subscriptions 1──N webhook_deliveries

notification_templates 1──N notification_messages
notification_messages 1──N notification_logs

search_documents ──── (indexed view of products/categories/collections)

—————————————————————

========================================

10.2 SECURITY DETAILS

========================================

--- Rate Limiting ---

All rate limiting uses the sliding window algorithm backed by Redis sorted sets.

- Endpoint Group: Auth (login, register, password-reset) | Limit: 5 requests | Window: 15 min | Key: `rl:auth:{email}`
- Endpoint Group: Store API reads (catalog, search) | Limit: 100 requests | Window: 1 min | Key: `rl:store:read:{ip}`
- Endpoint Group: Store API mutations (cart, checkout) | Limit: 30 requests | Window: 1 min | Key: `rl:store:mut:{session_id}`
- Endpoint Group: Admin API | Limit: 60 requests | Window: 1 min | Key: `rl:admin:{user_id}`
- Endpoint Group: Webhook inbound | Limit: 100 requests | Window: 1 min | Key: `rl:webhook:{provider}`

Response on limit exceeded:

[CODE] HTTP/1.1 429 Too Many Requests
Retry-After: 37
X-RateLimit-Limit: 5
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1700001200

{
  "errors": [{
    "message": "Rate limit exceeded. Try again in 37 seconds.",
    "extensions": {
      "code": "RATE_LIMITED",
      "retryAfter": 37
    }
  }]
}

Implementation: NestJS ThrottlerGuard extended with a custom Redis-backed ThrottlerStorage. Rate limit metadata is attached via a @RateLimit() decorator per resolver or controller.

--- Security Headers ---

Applied globally via NestJS middleware (using helmet with custom overrides):

- Header: `Strict-Transport-Security` | Value: `max-age=31536000; includeSubDomains` | Purpose: Force HTTPS for 1 year
- Header: `X-Content-Type-Options` | Value: `nosniff` | Purpose: Prevent MIME-type sniffing
- Header: `X-Frame-Options` | Value: `DENY` | Purpose: Prevent clickjacking
- Header: `Content-Security-Policy` | Value: `default-src 'self'` (configurable via env) | Purpose: Restrict resource loading
- Header: `X-Request-Id` | Value: `<UUID v4>` | Purpose: Request correlation across logs
- Header: `Referrer-Policy` | Value: `strict-origin-when-cross-origin` | Purpose: Limit referrer leakage
- Header: `X-DNS-Prefetch-Control` | Value: `off` | Purpose: Disable DNS prefetching
- Header: `Permissions-Policy` | Value: `camera=(), microphone=(), geolocation=()` | Purpose: Restrict browser features
- Header: `Cache-Control` | Value: `no-store` (on auth endpoints) | Purpose: Prevent caching of sensitive responses

The X-Request-Id header is generated at the edge if not present, propagated through all internal service calls, and included in every log line (via Pino requestId binding).

--- CORS ---

Configured via @nestjs/platform-express CORS options, per API surface:

Store API (/graphql):

[CODE] {
  origin: process.env.STOREFRONT_ORIGINS?.split(','),  // e.g., ["https://shop.example.com"]
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id', 'X-RateLimit-Remaining'],
  maxAge: 86400,
}

Admin API (/admin/graphql):

[CODE] {
  origin: process.env.ADMIN_ORIGIN,  // e.g., "https://admin.example.com"
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id', 'X-RateLimit-Remaining'],
  maxAge: 86400,
}

- credentials: true is required for httpOnly refresh token cookies.
- Wildcard origins (*) are never used in production.
- Preflight responses are cached for 24 hours (maxAge: 86400).

--- Input Validation ---

Zod Schemas

All GraphQL input types have corresponding Zod schemas used in resolvers before business logic executes:

[CODE] const CreateProductSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(255).optional(),
  description: z.string().max(10000).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  categoryIds: z.array(z.string().uuid()).max(50).optional(),
  // ...
});

Custom GraphQL Scalars

- Scalar: `Email` | Validation: RFC 5322, max 254 chars, lowercased | Example: `user@example.com`
- Scalar: `URL` | Validation: Valid URL with https scheme | Example: `https://cdn.example.com/img.jpg`
- Scalar: `Currency` | Validation: ISO 4217, 3 uppercase letters | Example: `USD`
- Scalar: `DateTime` | Validation: ISO 8601 with timezone | Example: `2024-01-15T10:30:00Z`
- Scalar: `UUID` | Validation: UUID v4/v7 format | Example: `0192e5b1-...`

SQL Injection Prevention

Prisma ORM generates parameterized queries for all database operations. Raw queries (used only for complex reporting or full-text search) use Prisma's $queryRaw with tagged template literals, which auto-parameterize:

[CODE] // Safe: parameters are bound, not interpolated
const results = await prisma.$queryRaw`
  SELECT * FROM products WHERE search_vector @@ plainto_tsquery(${searchTerm})
`;

XSS Prevention

- The backend is a pure API (no HTML rendering). All responses are JSON.
- User-generated text fields (product descriptions, notes) are stored as-is but never rendered as HTML by the backend.
- The Content-Type: application/json header prevents browser HTML interpretation.
- Storefront clients are responsible for sanitizing any user-generated content before DOM insertion.

Additional Validations

- File uploads: MIME type validation, max file size (10 MB), allowed types (image/jpeg, image/png, image/webp).
- Pagination: first / last arguments capped at 100 to prevent excessive queries.
- Nested query depth: Apollo Server depthLimit plugin set to 10 to prevent deeply nested attacks.
- Query complexity: Apollo costAnalysis plugin with max cost of 1000 per query.

--- Secrets Management ---

Environment Variables

All secrets are injected as environment variables, validated at startup via a Zod schema:

[CODE] const EnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),
  ENCRYPTION_KEY: z.string().length(64),  // 256-bit hex
  // ...
});

Application fails fast on startup if any required secret is missing or malformed.

Production Secret Storage

- Tool: AWS Secrets Manager | Usage: Primary: DB credentials, JWT keys, encryption keys
- Tool: Doppler | Usage: Alternative: unified secret management across environments
- Tool: 1Password CLI | Usage: CI/CD: injecting secrets into build pipelines

Secrets are rotated on a schedule (JWT keys: 90 days, DB passwords: 30 days) via automated rotation policies.

Webhook Signing Secrets

- Each webhook_subscription has a unique HMAC-SHA256 signing secret.
- Secrets are generated as 32 random bytes (hex-encoded) at subscription creation time.
- Stored encrypted in the database (secret_encrypted column, AES-256-GCM with application encryption key).
- Webhook payloads are signed: X-Webhook-Signature: sha256=<hex(HMAC(secret, body))>.
- Subscribers verify the signature before processing.

API Keys (Admin)

- API keys are generated as 32 random bytes, Base62-encoded, prefixed with ecom_ (e.g., ecom_a3Bf9c...).
- Only the SHA-256 hash is stored in the database. The plaintext is shown exactly once at creation.
- API keys can be scoped to specific permissions and have an optional expiry.
- Revocation is immediate (delete the hash from DB, add to Redis deny-list for active session window).

PII Masking in Logs

Pino logger is configured with a custom redact option:

[CODE] {
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.passwordHash',
      '*.email',
      '*.phone',
      '*.creditCard',
      '*.token',
      '*.secret',
      '*.apiKey',
    ],
    censor: '[REDACTED]',
  },
}

- Structured logging (JSON) is used in all environments for machine-parseable output.
- Log levels: error, warn, info, debug (debug disabled in production).
- Every log entry includes requestId, userId (if authenticated), and traceId for distributed tracing.
- Logs are shipped to a centralized platform (Datadog, Grafana Loki, or AWS CloudWatch) with retention policies aligned to compliance requirements.

========================================

10.4 LOGGING STANDARDS

========================================

--- Log Levels ---

- Level: **error** | Use Case: Unhandled exceptions, payment failures, data integrity violations | Action: Alert on-call immediately
- Level: **warn** | Use Case: Retryable failures, deprecated usage, rate limit hits, slow queries (>500ms) | Action: Monitor dashboards, investigate trends
- Level: **info** | Use Case: Request lifecycle, order placed, payment captured, job completed, login events | Action: Audit trail, business metrics
- Level: **debug** | Use Case: SQL queries, cache hits/misses, detailed flow steps, serialized payloads | Action: Development and troubleshooting only

Production deployments MUST run at info level minimum. Never set production to debug unless actively investigating an incident (revert within 1 hour).

--- Structured Log Format (Pino) ---

All services use [Pino](https://github.com/pinojs/pino) for structured JSON logging. Every log entry includes the following fields:

[CODE] {
  "timestamp": "2026-02-24T14:32:01.123Z",
  "level": "info",
  "requestId": "req_a1b2c3d4",
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "spanId": "00f067aa0ba902b7",
  "service": "api",
  "module": "orders",
  "message": "Order placed successfully",
  "userId": "usr_abc123",
  "orderId": "ord_xyz789",
  "durationMs": 142
}

Required fields (every entry):

- timestamp — ISO 8601 with millisecond precision
- level — error / warn / info / debug
- requestId — propagated from X-Request-Id header (generated if absent)
- traceId — OpenTelemetry trace ID for distributed tracing
- service — api or worker
- module — domain module name (auth, orders, payments, inventory, catalog, search, cart, checkout)
- message — human-readable description

Optional contextual fields:

- userId — authenticated user (never for anonymous)
- orderId, paymentId, cartId — relevant entity IDs
- error — serialized error object (message, stack, code) on error-level entries
- durationMs — operation duration for performance tracking
- spanId — OpenTelemetry span ID

--- Correlation ---

- The requestId is injected via NestJS middleware at the request boundary and propagated through AsyncLocalStorage to all downstream calls, including BullMQ job payloads.
- BullMQ jobs carry requestId and traceId in their data so worker logs correlate back to the originating API request.
- GraphQL resolvers include the operation name in log context (query ProductDetail, mutation PlaceOrder).

--- PII Masking ---

All log serializers MUST apply masking before output. No raw PII reaches log storage.

- Data Type: Email | Masking Rule: Mask local part except first char | Example: `a***@example.com`
- Data Type: Phone | Masking Rule: Mask all except last 4 digits | Example: `***1234`
- Data Type: Credit card | Masking Rule: Never logged | Example: —
- Data Type: Address | Masking Rule: Never logged in full | Example: City + country only if needed
- Data Type: Passwords | Masking Rule: Never logged | Example: —
- Data Type: Tokens (JWT, API keys) | Masking Rule: Never logged | Example: —
- Data Type: IP addresses | Masking Rule: Logged for rate limiting only, rotated out after 7 days | Example: —

Implementation: register Pino serializers that intercept known PII field names (email, phone, address, password, token, authorization) and apply redaction.

--- Log Retention ---

- Environment: Production | Hot Storage (searchable): 30 days | Cold Storage (archived): 90 days (S3/Glacier)
- Environment: Staging | Hot Storage (searchable): 7 days | Cold Storage (archived): None
- Environment: Development | Hot Storage (searchable): Local only (stdout) | Cold Storage (archived): None

Production logs are shipped to a centralized logging platform (ELK, Datadog, or CloudWatch) via Pino transport. Cold archives are compressed and stored in S3 with lifecycle policies.

—————————————————————

========================================

10.5 DISASTER RECOVERY

========================================

--- Backup Strategy ---

- Component: **PostgreSQL** | Backup Method: Daily automated snapshots + continuous WAL archiving | RPO: ≤ 1 hour (WAL), ≤ 24 hours (snapshot only) | RTO: ≤ 4 hours full restore
- Component: **Redis** | Backup Method: No backup — ephemeral, rebuildable from DB state | RPO: N/A | RTO: Minutes (restart)
- Component: **Meilisearch** | Backup Method: No backup — rebuildable from DB via full re-index job | RPO: N/A | RTO: ~30 min (re-index)
- Component: **S3 / Media** | Backup Method: S3 versioning enabled, cross-region replication for production | RPO: 0 (replicated) | RTO: Minutes (automatic)

PostgreSQL backup details:

- Managed (RDS/Cloud SQL): enable automated backups with 7-day retention, point-in-time recovery (PITR) via WAL archiving.
- Self-hosted: pg_basebackup daily + WAL archiving to S3 via wal-g or pgBackRest. Test restores monthly.
- Backup verification: automated weekly restore to a throwaway instance, validate row counts on critical tables (orders, payments, customers).

--- Failure Scenarios and Recovery ---

>> PostgreSQL Down

- Aspect: **Detection** | Detail: Health check endpoint returns `db: unhealthy`, alerts fire
- Aspect: **Managed DB (RDS multi-AZ)** | Detail: Automatic failover to standby replica (~60-120s). Connection string unchanged (DNS failover). Application retries with exponential backoff.
- Aspect: **Self-hosted** | Detail: Promote read replica manually. Update `DATABASE_URL` environment variable. Restart API and worker pods.
- Aspect: **During outage** | Detail: API returns `503 Service Unavailable` for all write operations. Cached reads (Redis) may continue serving product listings and catalog data. BullMQ jobs that require DB writes will fail and retry.
- Aspect: **Post-recovery** | Detail: Verify data consistency. Check for failed BullMQ jobs in the dead-letter queue. Run smoke tests.

>> Redis Down

- Aspect: **Detection** | Detail: Health check returns `redis: unhealthy`, BullMQ connection error logs
- Aspect: **Impact — caching** | Detail: API degrades to uncached mode. All requests hit PostgreSQL directly. Expect increased latency and DB load.
- Aspect: **Impact — rate limiting** | Detail: Rate limiting disabled (temporarily open). Monitor for abuse manually.
- Aspect: **Impact — BullMQ** | Detail: All background jobs pause. Webhooks, email notifications, search indexing are delayed but not lost (Redis persists BullMQ jobs via RDB/AOF if configured).
- Aspect: **Impact — sessions/carts** | Detail: Guest cart data stored only in Redis is lost. Customers must re-add items. Authenticated carts persisted in PostgreSQL are unaffected.
- Aspect: **Recovery** | Detail: Restart Redis. BullMQ auto-reconnects and resumes processing. Caches rebuild on demand (lazy population). No manual intervention required.

>> Meilisearch Down

- Aspect: **Detection** | Detail: Health check returns `search: unhealthy`
- Aspect: **Impact** | Detail: Search and filtered product listing pages return structured error: `{ code: "SEARCH_UNAVAILABLE", message: "Search is temporarily unavailable" }`
- Aspect: **Fallback** | Detail: API falls back to limited PostgreSQL-based product listing: category-filtered queries, basic sorting (price, date), no faceted search. GraphQL resolvers detect Meilisearch unavailability and switch data source transparently.
- Aspect: **Recovery** | Detail: Restart Meilisearch. Trigger the `search:reindex-all` BullMQ job to perform a full re-index from PostgreSQL. Verify index document counts match DB counts.

>> Worker Down

- Aspect: **Detection** | Detail: BullMQ job queue depth increasing, no jobs completing
- Aspect: **Impact** | Detail: Events queue up in Redis. Webhook processing, email/SMS notifications, search index updates, and analytics forwarding are delayed but not lost. Payment webhook retries from providers (Stripe) will queue.
- Aspect: **Recovery** | Detail: Restart worker process/container. BullMQ automatically picks up pending jobs from the queue. Monitor dead-letter queue for jobs that exceeded max retries during downtime.

>> S3 / Media Storage Down

- Aspect: **Detection** | Detail: Media upload API returns errors, health check degrades
- Aspect: **Impact** | Detail: Product image and asset uploads fail. Users see upload error messages. Existing media continues to be served from CDN cache (CloudFront/Cloudflare).
- Aspect: **Recovery** | Detail: S3 recovers (AWS SLA: 99.99% availability). Queued uploads can be retried by the client. No data loss due to S3 durability (99.999999999%).

--- Runbook Checklist ---

- Detect: monitor alert fires (PagerDuty/Opsgenie) or health endpoint returns degraded status.
- Identify: check /health endpoint JSON response to isolate the failing component (db, redis, search, worker).
- Assess: determine scope of impact — full outage vs. degraded mode.
- Recover: follow the component-specific recovery steps above.
- Verify: run smoke test suite against the environment (npm run test:smoke).
- Communicate: update status page, notify stakeholders via Slack/Discord.
- Post-mortem: within 48 hours, document timeline, root cause, and corrective actions.

—————————————————————

========================================

12. TESTING STRATEGY

========================================

--- Test Pyramid ---

[CODE]         /  E2E  \         10% — Full API flows, critical paths only
       /----------\
      / Integration \      20% — Module-level with real DB + Redis
     /----------------\
    /    Unit Tests     \  70% — Pure functions, services, validators
   /____________________\

- Unit tests (70%): Pure functions, service methods with mocked dependencies (repositories, external APIs), validators, transformers, DTOs, guards, interceptors, utility functions.
- Integration tests (20%): Module-level tests with real PostgreSQL and Redis via testcontainers. GraphQL resolvers execute against actual Prisma client. Tests verify correct SQL generation, transaction behavior, and cross-service interactions.
- E2E tests (10%): Full API flows via HTTP/GraphQL using supertest. Cover critical revenue paths only: checkout, payment processing, order management. Run against a fully composed application with all services.

--- Tooling ---

- Tool: **Jest** | Purpose: Test runner, assertion library, mocking
- Tool: **Supertest** | Purpose: HTTP/GraphQL integration and E2E test client
- Tool: **Testcontainers** | Purpose: Ephemeral PostgreSQL + Redis instances in CI (Docker-based)
- Tool: **Factory functions** | Purpose: Test data generation (not static fixtures) — composable, type-safe, overrideable
- Tool: **MSW (Mock Service Worker)** | Purpose: External API mocks for Stripe, shipping carriers, email providers
- Tool: **jest-extended** | Purpose: Additional matchers for cleaner assertions
- Tool: **@golevelup/ts-jest** | Purpose: NestJS-specific testing utilities (createMock)

Factory function pattern (preferred over fixtures):

[CODE] // factories/order.factory.ts
const buildOrder = (overrides: Partial<Order> = {}): Order => ({
  id: generateCuid(),
  status: OrderStatus.PENDING,
  customerId: generateCuid(),
  totalAmount: 9999,
  currency: 'USD',
  createdAt: new Date(),
  ...overrides,
});

--- Coverage Targets ---

- Scope: Overall project | Minimum Coverage: 80%
- Scope: Checkout module | Minimum Coverage: 90%
- Scope: Payments module | Minimum Coverage: 90%
- Scope: Inventory module | Minimum Coverage: 90%
- Scope: Auth module | Minimum Coverage: 85%
- Scope: New code (diff coverage) | Minimum Coverage: Must not decrease overall coverage

Coverage is enforced in CI. PRs that drop coverage below thresholds are blocked.

--- Test Patterns ---

- Arrange-Act-Assert (AAA): every test follows this structure explicitly.
- One assertion per test (preferred): each test verifies one behavior. Multiple assertions allowed only when verifying a single logical outcome (e.g., response status + body).
- Test behavior, not implementation: assert on outputs and side effects, not internal method calls. Refactoring should not break tests.
- No testing private methods: if a private method needs direct testing, it should be extracted into a separate utility.
- Payment and webhook flows: test with recorded provider responses (Stripe webhook payloads captured from test mode). Store fixtures in __fixtures__/stripe/ with version-dated filenames.
- Database tests: each integration test runs in a transaction that rolls back, or uses a per-test schema reset. No test depends on another test's data.
- Time-dependent tests: inject clock/time provider, never rely on Date.now() directly in testable code.

--- Running Tests ---

[CODE] # Unit tests (fast, no external dependencies)
npm test

# Unit tests in watch mode (development)
npm run test:watch

# Integration tests (spins up PostgreSQL + Redis via testcontainers)
npm run test:integration

# E2E tests (full API against composed services)
npm run test:e2e

# Coverage report (unit + integration combined)
npm run test:coverage

# Single module
npm test -- --testPathPattern=modules/orders

--- What to Test per Module ---

>> Auth

- User registration (validation, duplicate detection, password hashing)
- Login (correct credentials, wrong password, non-existent user, locked account)
- Token refresh (valid refresh token, expired token, revoked token)
- RBAC guards (admin-only endpoints, customer-only endpoints, unauthenticated access)
- Rate limiting (brute-force login protection triggers after threshold)
- Password reset flow (token generation, expiry, single-use)

>> Cart

- Guest cart creation and CRUD (add item, update quantity, remove item)
- Customer cart persistence across sessions
- Cart merge on login (guest cart + existing customer cart)
- Coupon application (valid, expired, minimum spend, single-use)
- Cart total recalculation on item/coupon changes
- Cart item validation (product exists, variant exists, sufficient inventory)

>> Checkout

- Full checkout happy path (cart -> shipping -> payment -> order)
- Inventory reservation on checkout start (quantity decremented)
- Reservation TTL expiry (unreserved after timeout, stock returned)
- Address validation
- Shipping method selection and cost calculation
- Checkout idempotency (duplicate submissions produce same order)

>> Orders

- Order placement idempotency (idempotency key prevents duplicate orders)
- Status transitions (pending -> confirmed -> shipped -> delivered; invalid transitions rejected)
- Order snapshot immutability (price, product data frozen at order time)
- Order cancellation (only from valid states, inventory released)
- Order history queries (pagination, filtering by status/date)

>> Payments

- Webhook signature verification (valid, invalid, replay attack)
- Webhook processing idempotency (duplicate webhook delivery handled)
- Payment state machine transitions (pending -> authorized -> captured -> refunded)
- Partial refund handling
- Payment failure handling (card declined, insufficient funds)
- Reconciliation between payment provider state and local state

>> Inventory

- Stock reservation (decrement available, increment reserved)
- Reservation release (on checkout timeout, on order cancellation)
- Concurrent access (two checkouts for last item — one succeeds, one fails)
- Low-stock threshold alerts
- Inventory adjustment audit trail

>> Search

- Index sync on product create/update/delete (verify Meilisearch document matches DB)
- Full re-index job correctness (document count matches, no stale data)
- Filter and facet correctness (price range, category, attributes)
- Search relevance basics (exact match ranks higher than partial)
- Typo tolerance behavior

—————————————————————

========================================

13. CI/CD PIPELINE

========================================

--- GitHub Actions Workflows ---

>> PR Pipeline (`on: pull_request`)

Runs on every pull request targeting main. All steps must pass before merge.

[CODE] name: PR Pipeline
on:
  pull_request:
    branches: [main]

jobs:
  lint:
    # ESLint + Prettier check (no auto-fix, fail on violations)
    - npx eslint . --max-warnings=0
    - npx prettier --check .

  typecheck:
    # TypeScript compilation check
    - npx tsc --noEmit

  unit-tests:
    # Fast unit tests, no external dependencies
    - npm test -- --ci --coverage

  integration-tests:
    # Testcontainers spin up PostgreSQL + Redis
    # Requires Docker-in-Docker or a runner with Docker access
    - npm run test:integration -- --ci

  build:
    # Ensure production build compiles without errors
    - npm run build

  schema-validation:
    # Prisma schema is valid
    - npx prisma validate
    # GraphQL schema linting (no breaking changes)
    - npx graphql-inspector validate ./schema.graphql

  migration-check:
    # No pending migrations that haven't been generated
    - npx prisma migrate diff --from-migrations --to-schema-datamodel --exit-code

PR requirements: all jobs green, at least 1 approval, no decrease in coverage.

>> Main Branch Pipeline (`on: push` to `main`)

Runs after PR merge. Handles deployment to staging.

[CODE] name: Main Pipeline
on:
  push:
    branches: [main]

jobs:
  # Steps 1-6: All PR pipeline checks (repeated for safety)

  e2e-tests:
    # Full E2E suite against composed services
    - docker compose -f docker-compose.test.yml up -d
    - npm run test:e2e -- --ci
    needs: [unit-tests, integration-tests]

  coverage-gate:
    # Fail if coverage drops below 80% overall or 90% on critical paths
    - npm run test:coverage -- --ci
    needs: [unit-tests, integration-tests]

  build-and-push:
    # Multi-stage Docker build
    - docker build --target production -t ghcr.io/$REPO:$SHA .
    - docker push ghcr.io/$REPO:$SHA
    - docker tag ghcr.io/$REPO:$SHA ghcr.io/$REPO:latest
    - docker push ghcr.io/$REPO:latest
    needs: [e2e-tests, coverage-gate]

  deploy-staging:
    # Deploy to staging environment (auto)
    - kubectl set image deployment/api api=ghcr.io/$REPO:$SHA
    - kubectl set image deployment/worker worker=ghcr.io/$REPO:$SHA
    - npx prisma migrate deploy
    needs: [build-and-push]

  smoke-tests:
    # Verify staging health after deploy
    - curl -f https://staging-api.example.com/health
    - npm run test:smoke -- --env=staging
    needs: [deploy-staging]

>> Release Pipeline (`on: push` tags `v*`)

Triggered by semver tags (v1.2.3). Deploys to production.

[CODE] name: Release Pipeline
on:
  push:
    tags: ['v*']

jobs:
  deploy-production:
    steps:
      # 1. Deploy application (rolling update)
      - kubectl set image deployment/api api=ghcr.io/$REPO:$TAG --namespace=production
      - kubectl set image deployment/worker worker=ghcr.io/$REPO:$TAG --namespace=production

      # 2. Run database migrations
      - npx prisma migrate deploy

      # 3. Health check (wait for healthy pods)
      - kubectl rollout status deployment/api --timeout=300s --namespace=production
      - curl -f https://api.example.com/health

      # 4. Smoke tests
      - npm run test:smoke -- --env=production

      # 5. Notify team
      - post to Slack channel with release version, changelog, and deploy status

Rollback: if health check or smoke tests fail, kubectl rollout undo deployment/api --namespace=production triggers automatic rollback. The failed tag is marked in GitHub Releases.

--- Environments ---

- Environment: **local** | Deployment: `docker compose up` | Data: Seed data (`prisma db seed`) | Access: Developer machine, hot reload via volume mounts
- Environment: **staging** | Deployment: Auto-deploy on merge to `main` | Data: Anonymized subset of production data, refreshed weekly | Access: Team-wide, used for QA and integration testing
- Environment: **production** | Deployment: Manual promotion via git tag (`v*`) | Data: Real customer data | Access: Restricted access, audit-logged

--- Database Migrations in CI ---

Execution:

- CI always uses prisma migrate deploy (applies pending migrations). Never use prisma migrate dev in CI — it resets data and generates new migrations.
- Local development uses prisma migrate dev for iterating on schema changes.

Review process:

- Every migration generates a .sql file in prisma/migrations/. This file is committed and reviewed in the PR.
- Reviewers verify: no DROP without data migration, no exclusive locks on large tables, no breaking column renames without aliases.

Rollback strategy:

- Forward-only migrations. Never edit or delete an existing migration file.
- To roll back a change, create a new migration that reverses the effect.
- Example: if a column was added, the rollback migration drops it. If a column was renamed, the rollback migration renames it back.

Zero-downtime requirements:

- No ALTER TABLE ... ADD COLUMN ... NOT NULL without a default value.
- No CREATE INDEX without CONCURRENTLY on tables with >100k rows.
- Large data migrations run as background jobs, not in the migration file.
- Column removal follows a 3-phase approach: (1) stop writing, (2) deploy, (3) drop column in next release.

--- Docker ---

Multi-stage Dockerfile:

[CODE] # Stage 1: Install dependencies
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# Stage 2: Build
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# Stage 3: Production
FROM node:20-alpine AS production
WORKDIR /app
RUN addgroup -g 1001 appgroup && adduser -u 1001 -G appgroup -s /bin/sh -D appuser
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma
USER appuser
EXPOSE 3000
CMD ["node", "dist/main.js"]

Targets:

- api: CMD ["node", "dist/main.js"] — runs the NestJS HTTP/GraphQL server.
- worker: CMD ["node", "dist/worker.js"] — runs the BullMQ worker process.
- Same image, different entrypoint. Keeps build cache efficient and ensures API and worker always run the same code version.

Health check endpoint: GET /health

[CODE] {
  "status": "healthy",
  "version": "1.4.2",
  "uptime": 84321,
  "checks": {
    "database": { "status": "healthy", "latencyMs": 3 },
    "redis": { "status": "healthy", "latencyMs": 1 },
    "meilisearch": { "status": "healthy", "latencyMs": 12 }
  }
}

Returns 200 when all checks pass, 503 when any check fails. Used by Kubernetes liveness/readiness probes and CI smoke tests.

—————————————————————

========================================

SEO SUPPORT (STOREFRONT API)

========================================

--- API-Provided SEO Data ---

The headless API exposes all data required for server-side rendering of SEO-critical elements. The storefront (Next.js, Nuxt, Remix, etc.) consumes these fields and renders them into HTML.

>> Canonical URLs

- Every product, category, collection, and content page returns a canonicalUrl field.
- Generated from the entity slug: https://store.example.com/products/{slug}.
- Handles duplicates: variant URLs point canonical to the parent product.

>> Meta Tags

- metaTitle — max 60 characters, falls back to entity name if not set.
- metaDescription — max 160 characters, falls back to truncated entity description.
- Exposed via GraphQL on all SEO-enabled entities.

>> Open Graph Data

- og:title — uses metaTitle or entity name.
- og:description — uses metaDescription or truncated description.
- og:image — uses ogImageUrl field, falls back to primary product image.
- og:type — product for products, website for categories/collections.
- og:url — canonical URL.

>> JSON-LD Structured Data

- API returns pre-built JSON-LD objects for storefront injection:
- Product schema: name, description, image, sku, price, currency, availability, brand, reviews/aggregateRating.
- BreadcrumbList: auto-generated from category hierarchy.
- Organization: store-level (configured in admin).
- Returned as a jsonLd field (JSON string) on relevant GraphQL types.

>> Sitemap

- GET /sitemap.xml — paginated sitemap index.
- GET /sitemap/products.xml?page=1 — product URLs, includes lastmod, changefreq: weekly, priority: 0.8.
- GET /sitemap/categories.xml — category URLs, changefreq: weekly, priority: 0.6.
- GET /sitemap/pages.xml — static content pages.
- Max 50,000 URLs per sitemap file (Google limit). Pagination via sitemap index.
- Regenerated on a schedule (daily via BullMQ cron job) and cached in Redis.

>> robots.txt

- GET /robots.txt — configurable via admin settings.
- Default: allow all crawlers, reference sitemap URL.
- Staging environment: Disallow: / (prevent indexing).

>> Slug Management

- Slugs are auto-generated from entity names using slugify (lowercase, hyphenated, ASCII-only).
- Slugs are unique per entity type (enforced by database unique constraint).
- Slugs are editable via admin API (old slugs create 301 redirect entries).
- Redirect chain stored in SlugRedirect table: { oldSlug, newSlug, entityType, entityId }.

--- SEO Entity Fields ---

- Entity: Product | slug: Required, unique | meta_title: Optional (fallback: name) | meta_description: Optional (fallback: description) | og_image_url: Optional (fallback: primary image)
- Entity: Category | slug: Required, unique | meta_title: Optional (fallback: name) | meta_description: Optional (fallback: description) | og_image_url: —
- Entity: Collection | slug: Required, unique | meta_title: Optional (fallback: name) | meta_description: Optional (fallback: description) | og_image_url: —
- Entity: ContentPage | slug: Required, unique | meta_title: Optional (fallback: title) | meta_description: Optional (fallback: excerpt) | og_image_url: Optional

All SEO fields are nullable in the database with application-level fallback logic. Admin UI shows character count warnings for meta_title (>60) and meta_description (>160).

—————————————————————

========================================

ANALYTICS INTEGRATION HOOKS

========================================

--- Event-Based Analytics ---

All domain events emitted through the application event bus (NestJS EventEmitter2 -> BullMQ) can be consumed by an analytics pipeline.

Architecture:

[CODE] Domain Event → EventEmitter2 → BullMQ Queue (analytics) → Analytics Worker → External Provider

- A dedicated analytics BullMQ queue processes analytics events asynchronously.
- The analytics consumer is opt-in per deployment — disabled by default, enabled via ANALYTICS_ENABLED=true.
- Events are fire-and-forget from the domain perspective. Analytics failures never affect business logic.

Standardized e-commerce events (GA4-compatible):

- Event Name: `view_item` | Trigger: Product detail page viewed (reported by storefront) | Key Data: item_id, item_name, price, currency, category
- Event Name: `add_to_cart` | Trigger: Item added to cart | Key Data: item_id, item_name, quantity, price, currency
- Event Name: `remove_from_cart` | Trigger: Item removed from cart | Key Data: item_id, item_name, quantity, price, currency
- Event Name: `begin_checkout` | Trigger: Checkout initiated | Key Data: items[], cart_value, currency, coupon
- Event Name: `add_shipping_info` | Trigger: Shipping method selected | Key Data: shipping_tier, items[], value
- Event Name: `add_payment_info` | Trigger: Payment method provided | Key Data: payment_type, items[], value
- Event Name: `purchase` | Trigger: Order placed successfully | Key Data: transaction_id, value, currency, tax, shipping, items[]
- Event Name: `refund` | Trigger: Refund processed | Key Data: transaction_id, value, items[] (partial refund)

Each event payload follows the GA4 event schema for direct compatibility with Google Analytics 4 and Segment.

--- API Support ---

Analytics payload in responses:

- GraphQL responses can include an optional analytics field containing tracking data relevant to the operation (e.g., addToCart mutation returns an analyticsEvent object the storefront can forward to client-side analytics).
- This enables server-side accuracy with client-side flexibility.

Session tracking:

- Anonymous visitors are assigned a session_id via a secure, HTTP-only cookie.
- session_id is a random UUID — no PII, no fingerprinting.
- Session duration: 30 minutes of inactivity (sliding window).
- session_id is included in analytics events for funnel analysis.

Server-side event forwarding:

- The analytics worker forwards events to external providers:
- Segment: via Segment Track API (batch mode, up to 500 events per request).
- GA4 Measurement Protocol: server-to-server event posting.
- Configuration via environment variables:
- ANALYTICS_PROVIDER — segment | ga4 | none
- ANALYTICS_API_KEY — provider API key (stored in secrets manager)
- ANALYTICS_BATCH_SIZE — number of events per batch (default: 100)
- ANALYTICS_FLUSH_INTERVAL_MS — max wait before flushing batch (default: 10000)

--- Privacy ---

Consent management:

- Analytics events are only emitted if the customer has granted consent.
- Consent is tracked via the CustomerConsent entity:

[CODE]   CustomerConsent {
    customerId: string
    analyticsConsent: boolean
    marketingConsent: boolean
    consentedAt: DateTime
    consentSource: 'banner' | 'account_settings' | 'api'
  }

- The analytics event emitter checks consent status before queueing events. No consent = no event.
- Anonymous/guest sessions: consent is tracked via a consent cookie (set by storefront banner). The API reads this cookie value to gate analytics emission.

No PII in analytics payloads:

- Events contain only: session_id, item IDs, quantities, prices, transaction IDs.
- No email, name, phone, address, or IP in analytics events.
- User identification in Segment/GA4 uses an opaque customerId (CUID), never email.

GDPR compliance:

- Customer data deletion (DELETE /customers/:id or GDPR erasure request) removes all analytics references:
- CustomerConsent records deleted.
- Analytics events in the queue referencing the customer are purged.
- A customer.data_deleted event is forwarded to the analytics provider to trigger upstream deletion (Segment user deletion API, GA4 user deletion API).
- Data retention: analytics events older than the configured retention period (default: 26 months, configurable via ANALYTICS_RETENTION_MONTHS) are purged via a scheduled BullMQ job.