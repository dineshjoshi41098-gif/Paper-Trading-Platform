---
description: Strict Clean Architecture, design system, TypeScript, testing, and workflow rules for both backend (Express/PostgreSQL) and frontend (React/Vite/Tailwind) in Paper-Trading-Platform.
---

# Paper-Trading-Platform Engineering Rules (`backend/` & `frontend/`)

All changes in `backend/` or `frontend/` MUST strictly obey these architectural boundaries, coding patterns, design tokens, and verification gates.

---

## 1. Global Workflow & Engineering Discipline

1. **Align & Plan First**: Before implementing non-trivial features, align on expected behavior, edge cases, API contracts, and authorization boundaries. Document the plan in `backend/docs/[FEATURE_NAME]_PLAN.md` (behavior summary, request/response schemas, guard order, layer-by-layer file breakdown).
2. **Implement Strictly Inside-Out**:
   - **Backend**: `domain → application → infrastructure → presentation`
   - **Frontend**: `domain → infrastructure / application → presentation → index.ts → src/app/ route`
   Run typechecking (`npx tsc --noEmit` / `npm run typecheck`) after each layer before moving outward.
3. **Zero `any` & Zero Dead Code**:
   - `"strict": true` everywhere. Never use `any` (use domain types or `unknown` with type narrowing).
   - Never leave unused imports/variables, commented-out code blocks, unreachable code, or `console.log`/`console.warn` calls (use `ILoggerService` on backend, `LoggingService` on frontend).
4. **Pre-Commit Verification Gate** (run after final edit):
   - **Backend** (`cd backend`): `npm run typecheck && npm run build && npm run lint && npm test`
   - **Frontend** (`cd frontend`): `npm run typecheck && npm run lint && npm run build`
   - Stage specific files with `git add <files>` (never `git add -A`).

---

## 2. Backend Architecture & Rules (`backend/`)

Stack: **TypeScript + Node.js + Express + PostgreSQL + Joi + Jest**.

### 2.1 Clean Architecture Layers & Dependencies

| Layer | Directory | Allowed Imports | Responsibility |
|---|---|---|---|
| **Domain** | `src/domain/` | `src/domain/**` only | Entities, enums, repository/service interfaces, record/use-case types, `DomainException` errors |
| **Application** | `src/application/` | `src/domain/**`, `src/shared/**` | Use cases, DTOs, mappers, application services, job processors |
| **Infrastructure** | `src/infrastructure/` | `src/domain/**`, `src/shared/**`, external SDKs | PostgreSQL repositories, DB/external adapters, `ScheduledJobRunner`, migrations |
| **Presentation** | `src/presentation/` | `src/application/**`, `src/domain/**`, `src/shared/**` (plus infra only in `factories/`) | Express controllers, routes, Joi validation schemas, composition-root factories |
| **Shared** | `src/shared/` | Nothing internal (or domain interfaces for error/auth middlewares) | `platformRates.ts`, middlewares, Swagger YAML, `ApiResponse`, math/crypto/time utils |

**Hard Dependency Rules**:
- **Domain** NEVER imports application, infrastructure, presentation, Express, or `pg`.
- **Application** injects domain interfaces (`I...Repository`, `I...Service`) only — NEVER concrete infrastructure or presentation classes.
- **Infrastructure** implements domain interfaces — NEVER imports application/presentation classes and NEVER holds business logic.
- **Presentation** `factories/` (`src/presentation/factories/appFactory.ts`) is the **only** composition root wiring concrete repositories, services, use cases, and controllers. Controllers/routes NEVER access repositories directly or contain business logic.
- **Import Paths**: Use **relative paths** (`../../../`) consistently in backend files so layer boundaries stay explicit.

### 2.2 Global Backend Conventions
- **No Inline Object Types** in method parameters or return types — always use named interfaces or type aliases.
- **Typed JSONB & DB Records**: Type JSONB fields with domain types, never `any`.
- **`DECIMAL` / `NUMERIC` from `pg`**: PostgreSQL returns numeric/decimal columns as `string`; always `parseFloat()` during entity rehydration (`fromDto` / `fromDatabase`).
- **Error Catching**: Always `catch (error: unknown)`, never `catch (error: any)`.
- **Platform Constants**: Store all rates, lot sizes, limits, TTLs, intervals, and timeouts in `src/shared/constants/platformRates.ts` — zero magic numbers in use cases, entities, or repositories.
- **Timestamps & Timezones**: Store system instants (`created_at`, `updated_at`, `expires_at`) as `timestamptz`, exchange as ISO 8601 UTC (`...Z`), and pass explicit IANA timezone (`IST_TIMEZONE = "Asia/Kolkata"` in `src/shared/utils/time.ts`) whenever computing market hours or local dates — never rely on host or DB session timezone.

### 2.3 Domain Layer (`src/domain/`)
- **Entities** (`src/domain/entities/[feature]/[Entity].ts`):
  - Declare a named `EntityData` / `Props` interface for constructor input.
  - Private `readonly` fields prefixed with `_` (e.g., `private readonly _id: string`) with public getters.
  - Static factories: `static create(props)` for new instances and `static fromDto(record)` (or `fromDatabase(record)`) for DB rehydration (`snake_case` → `camelCase`, `parseFloat()` for decimals).
  - Immutable updates: `private toData(): EntityData`; domain behavior methods return a **new** entity instance, never mutate in place.
  - Validate invariants in a private `validate()` method called from the constructor.
- **Enums** (`src/domain/enum/[EnumName].ts`): String enums with `UPPER_SNAKE_CASE` values. Never define enums inside entity files; never compare with raw string literals.
- **Record & Use-Case Types**:
  - DB row types in `src/domain/types/infrastructure/repositories/[entity]Repository.ts` named `*Record` with exact `snake_case` column names.
  - Use-case input/output types in `src/domain/types/application/usecases/[feature]/`.
- **Interfaces** (`src/domain/interfaces/`): Prefix with `I` (`IOrderRepository`, `IMarketFeedService`, `ILoggerService`, `ITradingController`). Repository methods are `async` returning `Promise<Entity | null>` / `Promise<Entity[]>` — never raw DB rows.
- **Domain Errors** (`src/domain/exceptions/`): Extend `DomainException` with `readonly code = "UPPER_SNAKE_CASE"` and `readonly category: ErrorCategory` (`"NOT_FOUND" | "UNAUTHORIZED" | "FORBIDDEN" | "CONFLICT" | "VALIDATION" | "LOCKED"`).

### 2.4 Application Layer (`src/application/`)
- **Use Cases** (`src/application/usecases/[feature]/`): Single public method `execute(request: RequestDTO): Promise<ResponseDTO>`. Inject only domain interfaces. Follow standard order:
  1. Log intent (IDs only — never secrets or full payloads).
  2. Fetch entities.
  3. Authorization / ownership guard.
  4. Business rule / state-transition guards.
  5. Invoke immutable domain method.
  6. Persist via repository (pass expected previous state for guarded transitions).
  7. Trigger non-blocking side effects (`try { ... } catch (err: unknown) { this.logger.error(...); }`).
  8. Log success and return typed response.
  Split use cases exceeding ~200 lines or mixing unrelated concerns.
- **DTOs** (`src/application/Dto/[feature]/`): Named `interface XxxRequestData` for constructor input; provide `static fromReq(req: IAuthenticatedRequest): XxxRequest` (never `req: any`).
- **Mappers & Services** (`src/application/mappers/`, `src/application/services/`): Extract shared transformations into static mappers and shared orchestration into application services.
- **Job Processors** (`src/application/services/jobs/`): Depend only on domain interfaces and follow an idempotent silent-skip pattern (if state already changed, log and return without throwing).

### 2.5 Infrastructure Layer (`src/infrastructure/`)
- **Repositories** (`src/infrastructure/repositories/[Entity]Repository.ts`): Implement `I[Entity]Repository`, inject `IDatabaseService` (`PostgresDatabaseService`).
  - **Parameterized queries only** (`$1, $2, ...`) — never concatenate SQL values.
  - Pass an explicit operation name string to every DB call (`"CREATE_ORDER"`, `"FIND_STRATEGY_BY_ID"`).
  - Use `databaseService.select<T>()`, `insert<T>()`, `update<T>()`; rehydrate with `Entity.fromDto(row)`.
  - Throw explicitly if `INSERT ... RETURNING *` or `UPDATE ... RETURNING *` returns 0 rows.
  - **Concurrency Guard**: Enforce expected prior status in SQL `WHERE` clauses (`WHERE id = $3 AND status = $4 RETURNING *`); throw a conflict error when 0 rows match.
- **External Services** (`src/infrastructure/externalServices/`): Validate required `process.env` vars in constructor/factory; normalize third-party errors.
- **Migrations** (`migrations/YYYYMMDD_description.sql`): Deterministic date-prefixed names; new columns on existing tables must have safe defaults (`NULL` or `DEFAULT ...`). Commands: `npm run migrate`, `npm run migrate:file -- <file>`, `npm run migrate:baseline`.
- **Scheduled Jobs** (`src/infrastructure/jobs/ScheduledJobRunner.ts`): Claim batches atomically using `UPDATE ... FOR UPDATE SKIP LOCKED` and route by `ScheduledJobType` enum.

### 2.6 Presentation Layer (`src/presentation/`)
- **Controllers** (`src/presentation/controllers/[Feature]Controller.ts`): Implement `I[Feature]Controller`, use `IAuthenticatedRequest`, parse DTO with `fromReq(req)`, return `ApiResponse`, and delegate errors to `handleControllerError(res, error, this.logger)` (`NOT_FOUND→404`, `UNAUTHORIZED→401`, `FORBIDDEN→403`, `CONFLICT→409`, `VALIDATION→422`, `LOCKED→429`, unknown→`500` without leaking stack traces).
- **Routes** (`src/presentation/routes/[feature]Routes.ts`): Declare static/specific routes **before** parameterized routes (`/:id/...` sub-resources before `GET /:id`). No role business logic in route files; instantiate shared rate limiters once.
- **Validation** (`src/presentation/validation/[feature]Validation.ts`): Joi schemas for request bodies; import domain enum values directly (`Joi.string().valid(...Object.values(MyEnum))`) rather than hardcoding literals.
- **Composition Root** (`src/presentation/factories/appFactory.ts`): Instantiate in strict order: `repositories → external services → application services → use cases → controllers`.
- **Swagger / OpenAPI**: Keep `src/shared/swagger/routes/[feature]Routes.yaml` updated for every endpoint change (schemas, status codes, `bearerAuth`, examples).

### 2.7 Automated Testing (`backend/__tests__/`)
- **Unit Tests** (`__tests__/unit/`): Test domain entities, pricing math, and use cases in isolation by mocking `I...Repository` / `I...Service` interfaces.
- **E2E Tests** (`__tests__/e2e/{feature}/tests/*.e2e.test.ts`): Test complete multi-step workflows against real Express routes and an **isolated test PostgreSQL database** (never dev/prod).
- **Test Data Management**: Clean tables in `beforeEach` in FK-safe order (`__tests__/helpers/testDb.ts`), and construct fixtures using fluent builders (`__tests__/helpers/builders.ts`) overriding only fields relevant to the test.

---

## 3. Frontend Architecture, Design System & Rules (`frontend/`)

Stack: **React 18 + Vite + TypeScript + Tailwind CSS + React Router DOM v7 + TanStack Query v5 + Phosphor Icons (`@phosphor-icons/react`)**.

### 3.1 Directory Blueprint & Architectural Boundaries

```text
src/
├── app/                     # Thin React Router route wrappers + RootRouter.tsx ONLY
├── features/<FeatureName>/  # Domain-sliced Clean Architecture modules
│   ├── domain/              # Pure TS: entities, types, presets, domain rules (NO React, NO HTTP)
│   ├── application/         # Pure TS/hooks orchestration (when needed)
│   ├── infrastructure/      # Feature API fetchers, React Query hooks, mappers
│   ├── presentation/
│   │   ├── components/      # Feature-local UI subcomponents & step/domain subfolders
│   │   ├── hooks/           # use<ScreenName>.ts (all state, effects, callbacks, mutations)
│   │   └── screens/         # <Feature>Screen.tsx (JSX & layout ONLY)
│   └── index.ts             # Public barrel API (ONLY entry point for external imports)
├── components/
│   ├── ui/                  # Shared primitives: Badge, Button, Card, Input, Modal, Select, Skeleton, Toast
│   ├── shared/              # Cross-feature composites: ConfirmModal, ErrorBoundary, OfflineBanner
│   └── navigation/          # NavBar, NavTabItem, RouteGuard
├── shared/
│   ├── api/                 # HttpClient.ts, TokenManager.ts, endpoints.ts (ENDPOINTS.*)
│   ├── constants/           # brand.ts, messages.ts, timeouts.ts, platformRates.ts, dimensions/*.ts
│   └── utils/               # analytics.ts, cacheInvalidation.ts (QUERY_KEYS), formatters.ts
├── services/                # LoggingService.ts
├── styles/                  # index.css (.num-mono), shadows.ts
└── lib/                     # queryClient.ts, utils.ts (cn())
```

**Critical Boundaries**:
1. **Thin Routes (`src/app/`)**: Route files (`*Route.tsx`) MUST NOT contain business logic, API hooks, or complex JSX — only wrap the feature screen in `<ErrorBoundary>`, `<RouteGuard>` (when auth/admin applies), and `<AppShellLayout>`.
2. **Feature Isolation & Barrel API (`index.ts`)**: External files and `src/app/` may ONLY import from `@/features/<FeatureName>`. NEVER deep-import internal feature paths (e.g., `@/features/Terminal/infrastructure/...`). Only export public screens, public domain types, and intentionally shared public mutations from `index.ts`; keep internal hooks/components/fetchers private. Never nest `features/` inside another feature.
3. **Hook–Screen Separation**: `*Screen.tsx` files contain JSX and layout only. Move all `useState`, `useEffect`, `useCallback`, form state, validation, derived calculations, and React Query calls into `presentation/hooks/use<ScreenName>.ts`. Export screen-owned helpers/constants from the hook file if needed — never re-declare them in the screen.
4. **Component & Flow Decomposition**:
   - Extract any UI pattern repeated 2+ times within a feature to `presentation/components/`; promote cross-feature primitives to `src/components/ui/` or `src/components/shared/`. Always reuse `@/components/ui` before building new controls.
   - Decompose 3+ step flows into step subcomponents under `presentation/components/<domain>/` with the screen acting only as step orchestrator.
   - Split complex forms into focused subcomponents with explicit `Props` interfaces.
   - Navigation stays split across `NavBar.tsx`, `NavTabItem.tsx`, and `RouteGuard.tsx`.
5. **Icons**: Use **only** `@phosphor-icons/react`. Never add `lucide-react` or custom inline SVG/PNG files for standard UI icons.

### 3.2 Closed Design System (Zero Hardcoded Visual Values)
1. **Closed Color Palette**:
   - Only use colors configured in `tailwind.config.ts → theme.extend.colors` (`background`, `surface`, `card`, `card-hover`, `input`, `border`, `border-strong`, `foreground`, `muted`, `dim`, `primary`, `primary-hover`, `primary-soft`, `profit`, `destructive`, `cyan`, `amber`, `indigo-soft`, `itm-tint`, `atm-tint`, `shadow`).
   - NEVER invent raw hex/RGBA literals (`#3B82F6`, `rgba(...)`) or arbitrary Tailwind color classes (`bg-[#123456]`).
   - **1:1 Sync Rule**: Every color in `tailwind.config.ts` MUST stay synced with `BRAND` in `src/shared/constants/brand.ts`.
   - **`className` first**: Use Tailwind classes (`bg-card`, `text-profit`, `text-destructive`) everywhere `className` is supported; use `BRAND.*` only for SVG strokes, Phosphor icon `color`, chart/gradient configs, and JS-only props.
2. **Typography & Numbers**:
   - Use Tailwind scale/classes (`font-sans` Inter, `font-mono` JetBrains Mono) and `.num-mono` from `src/styles/index.css` for tabular numeric cells (prices, P&L, strikes, margins).
   - Never hardcode raw font sizes in inline styles — use `FONT_SIZE.*` from `src/shared/constants/brand.ts` when JS/SVG font sizes are required.
3. **Spacing, Radius, Shadows & Dimensions**:
   - Use Tailwind spacing and radius tokens (`rounded-sm` 8px, `rounded-md` 12px, `rounded-lg` 16px, `rounded-xl` 24px, `rounded-xxl` 32px) plus `cn()` from `@/lib/utils`.
   - Use `cardShadowStyle`, `formShadowStyle`, or `createShadow()` from `src/styles/shadows.ts` (`BRAND.shadow`) — never hardcode `boxShadow` with `#000`.
   - Put non-Tailwind layout dimensions (chart heights, widths, offsets) into `src/shared/constants/dimensions/*.ts` with semantic names and re-export via `dimensions/index.ts`.
4. **Constants & Endpoints**:
   - Timeouts/polling/debounce → `TIMEOUTS.*` (`src/shared/constants/timeouts.ts`).
   - Trading/domain constants → `src/shared/constants/platformRates.ts`.
   - API routes → `ENDPOINTS.*` (`src/shared/api/endpoints.ts`) via `HttpClient`.

### 3.3 Copy, Accessibility, UX States & Cache Integrity
1. **Centralized Copy**: Put all user-facing strings in `src/shared/constants/messages.ts` under `ERROR_MESSAGES`, `SUCCESS_MESSAGES`, `INFO_MESSAGES`, and `CONFIRMATION_MESSAGES`. Never hardcode toast/error/empty/confirmation strings in JSX or hooks.
2. **Accessibility**: Use semantic HTML (`<button>`, `<label>`, `<nav>`, `<main>`), `aria-label` on icon-only controls, `disabled` + visual disabled styling (`opacity-50`), and keyboard-accessible modals/controls.
3. **Complete UI States**: Every screen/panel MUST handle:
   - **Loading**: `Skeleton` or loading state with `INFO_MESSAGES` and disabled submit buttons during `isPending`.
   - **Error**: `ERROR_MESSAGES` in `text-destructive`, retry button, and route `<ErrorBoundary>`.
   - **Empty**: `INFO_MESSAGES` + clear CTA.
   - **Validation & Double-Submit**: Disable submit while `isPending`; show inline validation hints matching backend Joi rules rather than silent disabled buttons.
   - **Text Overflow**: Guard long titles/table cells with `truncate` / `min-w-0` / `flex-1` so icons/badges are never pushed off-screen.
4. **Destructive Actions & Navigation**:
   - Gate destructive actions (e.g., strategy reset, square-off all) behind `ConfirmModal` using `CONFIRMATION_MESSAGES`.
   - Guard unsaved manual-save forms against accidental navigation when dirty.
   - Protect role-restricted routes with `<RouteGuard>`.
   - Emit `Toast` notifications using `SUCCESS_MESSAGES` / `ERROR_MESSAGES`.
5. **Session & Cache Freshness**:
   - Handle `TIMEOUTS.requestMs` and offline state (`OfflineBanner`) without signing out users on transient 5xx/network failures.
   - Use `QUERY_KEYS` and `invalidateTradingCaches` (`src/shared/utils/cacheInvalidation.ts`) after mutations; `await` required profile/query refreshes **before** navigating back.

### 3.4 Frontend Import Order (4 Blank-Line-Separated Groups)
```tsx
// 1. React & Router
import React, { useState } from "react";

// 2. Third-party libraries
import { useQuery } from "@tanstack/react-query";
import { TrendUp } from "@phosphor-icons/react";

// 3. Internal shared / UI / lib (@/)
import { Button, Card } from "@/components/ui";
import { BRAND } from "@/shared/constants/brand";
import { ERROR_MESSAGES } from "@/shared/constants/messages";
import { cn } from "@/lib/utils";

// 4. Feature-local relative imports
import { useFeatureScreen } from "../hooks/useFeatureScreen";
import { FeatureCard } from "../components/FeatureCard";
```

---

## 4. Final Self-Review Checklist (Backend & Frontend)

- [ ] **Architecture**: Plan doc in `backend/docs/` if new feature; strict inside-out order; no layer boundary violations; no deep imports into `@/features/<Feature>/*`; `src/app/` routes are thin wrappers; `appFactory.ts` is the sole backend composition root.
- [ ] **Type Safety & Hygiene**: Zero `any`; zero inline object types in backend signatures; `catch (err: unknown)`; `parseFloat()` on `pg` decimals; zero `console.*`; zero unused vars or dead code.
- [ ] **Backend Safety**: Parameterized SQL (`$1, $2`), SQL concurrency `WHERE` guards on status transitions, non-blocking side effects, Joi schemas reusing domain enums, specific routes before parameterized routes, Swagger YAML + migrations updated, unit & E2E tests passing against test DB.
- [ ] **Frontend Design & UX**: Zero raw hex/arbitrary colors; `tailwind.config.ts` and `brand.ts` synced; `@phosphor-icons/react` only; all copy in `messages.ts`; timeouts/endpoints/dimensions in `shared/constants` & `endpoints.ts`; shadows via `styles/shadows.ts`; loading/error/empty/validation/confirm/toast states complete.
- [ ] **Checks Passing**: `backend`: `typecheck`, `build`, `lint`, `test` pass; `frontend`: `typecheck`, `lint`, `build` pass.

