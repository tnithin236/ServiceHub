# ServiceHub

A multi-service booking marketplace for home and personal services (electricians, plumbers, cleaners, mechanics, tutors).

## Architecture

- **Modular Monolith Backend (`apps/api`)**: NestJS + TypeScript + Prisma + PostgreSQL (PostGIS) + Redis (BullMQ)
- **Web Application (`apps/web`)**: Next.js 15 + TypeScript (Customer Marketplace, OTP Login, AI Assistant, Bookings/Payment, Provider Portal, Admin Console)
- **Interactive API Docs**: `http://localhost:4000/api/docs` (Swagger / OpenAPI)

## Core Modules

- **Auth & RBAC**: OTP login, SHA-256 hashed OTPs & rotating refresh tokens, `JwtAuthGuard` + `RolesGuard`
- **Catalog & Geo-Search**: Categories/services, provider onboarding/KYC, PostGIS `ST_DWithin` / `ST_Distance` radius search with featured ranking
- **Booking State Machine**: Declarative transitions (`REQUESTED` → `PROVIDER_ACCEPTED` → `CONFIRMED` → `PROVIDER_EN_ROUTE` → `IN_PROGRESS` → `COMPLETED` → `SETTLED`) with transactional `BookingEvent` audit logs
- **Payments & Ledger**: Razorpay Route orders with settlement holds, HMAC-verified idempotent webhooks, double-entry `LedgerEntry` records, refunds, and daily reconciliation
- **Reviews & Async Queue**: Verified-booking-only reviews and Redis/BullMQ background notification worker
- **AI Assistant & WhatsApp**: Tool-restricted assistant with escalation guardrails + Meta WhatsApp Business Cloud API webhook & template/session messaging
- **Growth & Admin**: Provider subscriptions, featured listings, promo codes, revenue analytics (GMV/take rate), and dispute resolution

## Getting Started

1. Copy `.env.example` to `.env` and `apps/api/.env`.
2. Start PostgreSQL (with PostGIS on port `5433`) and Redis (`6379`):
   ```bash
   npm run db:up
   ```
3. Install dependencies & run migrations + seed:
   ```bash
   npm install
   npm --workspace=apps/api run prisma:migrate
   npm --workspace=apps/api run prisma:seed
   ```
4. Start development servers:
   ```bash
   npm run dev:api
   npm run dev:web
   ```
5. Run unit tests:
   ```bash
   npm test
   ```

## Demo Accounts (OTP Login)

- **Customer**: `+919876543210`
- **Provider** (`SparkFix Electricals`): `+919900112233`
- **Admin** (`Ops Admin`): `+919000000001`
