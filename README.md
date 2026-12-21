# ServiceHub

A multi-service booking marketplace for home and personal services (electricians, plumbers, cleaners, mechanics, tutors).

## Architecture

- **Modular Monolith Backend (`apps/api`)**: NestJS + TypeScript + Prisma + PostgreSQL (PostGIS) + Redis (BullMQ)
- **Web Application (`apps/web`)**: Next.js + TypeScript (Customer browse/book, Provider dashboard, Admin console)

## Getting Started

1. Copy `.env.example` to `.env` (and into `apps/api/.env` if needed).
2. Start PostgreSQL (with PostGIS) and Redis:
   ```bash
   docker compose up -d
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run database migrations & start development servers:
   ```bash
   npm run dev:api
   npm run dev:web
   ```
