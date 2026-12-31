# TradeDesk Paper — Full-Stack Clean Architecture Migration Plan

## 1. Behavior Summary

Migrate **TradeDesk Paper** (Indian F&O Paper Trading Terminal) from Python/FastAPI/SQLite + Vanilla JS into:
- **Backend (`backend/`)**: TypeScript + Node.js + Express + PostgreSQL using strict Clean Architecture (`domain → application → infrastructure → presentation`).
- **Frontend (`frontend/`)**: React Web (Vite) + TypeScript + Tailwind CSS + TanStack Query + React Router adapting the Clean Architecture feature-sliced blueprint (`src/features/<FeatureName>/{domain,application,infrastructure,presentation,index.ts}`).

### Preserved Functional Scope & Endpoints
1. **Auth (`/api/auth/*`)**:
   - `POST /api/auth/signup` — creates trader account, seeds initial `First strategy` (₹10,00,000 capital) & welcome desk message, records optional analytics event, issues session token (cookie + returned token).
   - `POST /api/auth/login` — verifies PBKDF2-HMAC-SHA256 password, records analytics event, issues session token.
   - `POST /api/auth/demo` — logs into pre-seeded Demo Trader account.
   - `POST /api/auth/logout` — invalidates session token & clears cookie.
   - `POST /api/auth/change-password` — verifies current password and updates hash.
   - `GET /api/auth/me` — returns authenticated user (or `null`), brand name, `practice_mode` flag, and optional `ga4_measurement_id`.
2. **Market & Pricing (`/api/market/*`)**:
   - `GET /api/market/tickers` — spot, change %, lot size, strike step, expiries, practice mode, IST market status.
   - `GET /api/market/chain` — ATM ± 20 option chain snapshot with IV, OI, Greeks (Delta, Gamma, Theta, Vega), PCR, Max Pain.
   - `POST /api/market/payoff` — Black-Scholes T+0, T+N, Expiry payoff curves, breakevens, PoP %, risk/reward, scenario Greeks, and SPAN + Exposure margin.
   - `POST /api/market/practice-mode` — toggles 24/7 Practice Mode (`app_settings`).
   - `POST /api/market/poll-now` — triggers immediate NSE Option Chain + Greeks fetch (with simulated fallback).
3. **Trading (`/api/*`)**:
   - `GET /api/strategies`, `POST /api/strategies`, `POST /api/strategies/:id/test-trade`, `POST /api/strategies/:id/reset`, `POST /api/strategies/:id/orders` (single + multi-leg basket with MARKET/LIMIT, resting limit, OCO SL/Target, margin & Indian F&O charges).
   - `DELETE /api/orders/:orderId` — cancels `WORKING` order (with SQL status guard `WHERE id = $1 AND status = 'WORKING'`).
   - `GET /api/positions`, `POST /api/positions/square-off` — open MTM positions summary, pending working orders, recent orders, and book/symbol square-off.
   - `GET /api/trade-log`, `GET /api/trade-log/csv` — KPIs, daily & cumulative P&L, Indian F&O charge stack, order audit ledger, and CSV export.
   - `GET /api/messages`, `POST /api/messages` — Desk Inbox messages and read-state tracking.
4. **Analytics & Admin (`/api/track`, `/api/admin/analytics`)**:
   - `POST /api/track` — anonymous/authenticated visitor telemetry.
   - `GET /api/admin/analytics` — Admin-only funnel, top events, page views, daily activity, registered traders, and recent event stream.
5. **Background Job Runner (`ScheduledJobRunner` / Market Tick Loop)**:
   - Polls `scheduled_jobs` (`FOR UPDATE SKIP LOCKED`) and processes NSE feed ticks / working limit & OCO SL/Target orders.

---

## 2. Validations & Guards (Execution Order)
1. **Request Schema Validation (Joi)** in presentation layer (`validation/*.ts`).
2. **Authentication & Role Guards**: `authMiddleware` (`Bearer` or `td_session` cookie validated against `sessions` table + expiry check) and `requireAdmin` / entity ownership check in use cases.
3. **Domain / Business Guards** inside use cases & entities:
   - Market hours gate (`09:15–15:30 IST`, Mon–Fri) unless `practice_mode === true`.
   - Quote staleness gate (`<= 60s` when not in practice mode).
   - Strategy ownership check (`strategy.userId === actorUserId`).
   - Portfolio margin check (SPAN ±6.5% stress + 2% exposure margin) — rejects if margin increases beyond available equity.
   - SQL concurrency guard on order cancellation / OCO fills (`AND status = 'WORKING'`).

---

## 3. Layer-by-Layer File Breakdown

| Layer | Purpose | Key Files |
|---|---|---|
| **Shared** | Constants, errors/responses, DB service, logger, middlewares, Swagger YAML | `src/shared/constants/platformRates.ts`, `src/shared/utils/*`, `src/shared/middlewares/*`, `src/shared/swagger/routes/*.yaml` |
| **Domain** | Entities, string enums, `DomainException` hierarchy, `I*` interfaces, DB record & use-case types | `src/domain/enum/*.ts`, `src/domain/entities/**/*.ts`, `src/domain/exceptions/*.ts`, `src/domain/interfaces/**/*.ts`, `src/domain/types/**/*.ts` |
| **Application** | Request/Response DTOs (`fromReq`), mappers, pricing/margin/charges/feed application services, use cases, job processors | `src/application/Dto/**/*.ts`, `src/application/services/**/*.ts`, `src/application/usecases/**/*.ts` |
| **Infrastructure** | PostgreSQL `pg` pool wrapper, SQL repositories (`fromDto`, parameterized `$1..$n`, concurrency guards), NSE HTTP adapter, ScheduledJobRunner, Seed service | `src/infrastructure/database/*.ts`, `src/infrastructure/repositories/*.ts`, `src/infrastructure/externalServices/*.ts`, `src/infrastructure/jobs/ScheduledJobRunner.ts` |
| **Presentation** | Joi validation schemas, controllers (`error: unknown` HTTP status map), routes (specific before `:id`), composition-root factories | `src/presentation/validation/*.ts`, `src/presentation/controllers/*.ts`, `src/presentation/routes/*.ts`, `src/presentation/factories/*.ts` |
| **Migrations & Tests** | Timestamped PostgreSQL DDL, migration runner, Jest unit & E2E suites | `migrations/20261231_initial_schema.sql`, `__tests__/unit/*.test.ts`, `__tests__/e2e/**/*.e2e.test.ts` |

---

## 4. Progress Checklist
- [x] Domain layer implemented (`npx tsc --noEmit` clean)
- [x] Application layer implemented (`npx tsc --noEmit` clean)
- [x] Infrastructure layer & PostgreSQL migrations implemented (`npx tsc --noEmit` clean)
- [x] Presentation layer & Swagger YAML implemented (`npx tsc --noEmit` & `npm run build` clean)
- [x] Unit & E2E tests passing
- [x] Frontend Clean Architecture migration implemented & verified
