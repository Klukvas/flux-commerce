# EFluxCom

Headless e-commerce platform: NestJS GraphQL API + Next.js admin panel.

## Tech Stack

**Backend:** NestJS, GraphQL (Apollo), Prisma, PostgreSQL, Redis, BullMQ, Zod

**Admin:** Next.js 16, React 19, URQL, Radix UI, Tailwind CSS, shadcn/ui

**Infrastructure:** MinIO (S3), Meilisearch, Mailpit (dev SMTP), Stripe, Monobank

## Prerequisites

- Node.js >= 20
- Docker & Docker Compose

## Quick Start

### 1. Infrastructure

```bash
npm run docker:up
```

Starts PostgreSQL, Redis, Meilisearch, MinIO and Mailpit.

### 2. Backend (port 3000)

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:push
npm run db:seed          # optional: test data
npm run start:dev
```

GraphQL Playground: http://localhost:3000/graphql

### 3. Admin Panel (port 3001)

```bash
cd admin
npm install
npm run codegen          # requires running backend
npm run dev
```

Admin UI: http://localhost:3001

## Available Scripts

### Backend

| Command | Description |
|---------|-------------|
| `npm run start:dev` | Start in watch mode |
| `npm run start:debug` | Start with debugger |
| `npm run build` | Build for production |
| `npm run start:prod` | Run production build |
| `npm run test` | Run unit tests |
| `npm run test:cov` | Tests with coverage |
| `npm run test:e2e` | Run E2E tests |
| `npm run lint` | Lint code |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate:dev` | Create migration |
| `npm run db:push` | Push schema to DB |
| `npm run db:seed` | Seed database |
| `npm run db:studio` | Open Prisma Studio |
| `npm run schema:export` | Export GraphQL schema |

### Admin

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server |
| `npm run build` | Build for production |
| `npm run codegen` | Generate GraphQL types |
| `npm run codegen:watch` | Watch mode codegen |
| `npm run test` | Run tests (Vitest) |
| `npm run test:coverage` | Tests with coverage |
| `npm run lint` | Lint code |

## Dev Services

| Service | URL | Credentials |
|---------|-----|-------------|
| GraphQL API | http://localhost:3000/graphql | |
| Admin Panel | http://localhost:3001 | |
| Prisma Studio | `npm run db:studio` | |
| MinIO Console | http://localhost:9001 | `efluxcom` / `efluxcom123` |
| Mailpit | http://localhost:8025 | |
| Meilisearch | http://localhost:7700 | Key: `efluxcom_meili_key` |

## Environment Variables

Copy `.env.example` to `.env` and configure. Key variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | API server port |
| `DATABASE_URL` | see `.env.example` | PostgreSQL connection string |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection |
| `JWT_ACCESS_SECRET` | change-me | JWT signing secret |
| `STRIPE_SECRET_KEY` | | Stripe API key |
| `MONOBANK_TOKEN` | | Monobank API token |
| `NOVA_POSHTA_API_KEY` | | Nova Poshta API key |

See `.env.example` for the full list.

## Seed Data

Run `npm run db:seed` to populate the database with test data.

### Admin Accounts

| Email | Password | Role | Sales Channel |
|---|---|---|---|
| `admin@efluxcom.local` | `Admin123!` | superadmin | all channels |
| `seller-a@efluxcom.local` | `Admin123!` | admin | Store A (Ukraine) |
| `seller-b@efluxcom.local` | `Admin123!` | admin | Store B (International) |

Password override: set `SEED_ADMIN_PASSWORD` env variable before seeding.

### Sales Channels

| Slug | Name | Currency | Locale |
|---|---|---|---|
| `store-a` | Store A (Ukraine) | UAH | uk-UA |
| `store-b` | Store B (International) | USD | en-US |
| `admin-panel` | Admin Panel | USD | en-US |

Each channel gets a dev API key on first seed (printed to console, prefix `sc_pk_`).
Use via `X-Sales-Channel-Api-Key` header.

### Catalog

- **55 products** (109 variants) across Clothing, Electronics, Home & Living, Accessories
- **19 categories** (4 root + 15 children), **5 collections**
- Store A only: 22 products, Store B only: 23, shared: 10

### Coupons

| Code | Discount | Limit |
|---|---|---|
| `SAVE10` | 10% off entire order | 1000 total, 1 per customer |
| `FREESHIP` | Free shipping | Min order $50 |

### Shipping

| Method | Carrier | Delivery | US Rate | Intl Rate |
|---|---|---|---|---|
| Standard | USPS | 5–7 days | $5.99 | $19.99 |
| Express | FedEx | 2–3 days | $14.99 | — |
| Free | USPS | 7–10 days | $0 (min $50) | — |

### Payments

| Provider | Currencies |
|---|---|
| Stripe | USD, EUR, GBP |
| Monobank | UAH, USD, EUR |

### Other

- **Currencies:** UAH, USD, EUR, GBP
- **Tax:** US-Texas, 8.25%
- **Warehouse:** Main Warehouse (WH-MAIN), Austin TX, 20–200 units/variant
- **Roles:** superadmin (all 10 permissions), admin (5 read-only permissions)
- **Notification templates:** order-confirmation, shipping-confirmation, password-reset, welcome
