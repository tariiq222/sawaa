# Sawa Backend — Conventions

This file provides guidance to Claude Code when working inside `apps/backend`. Read the root [CLAUDE.md](../../CLAUDE.md) first for stack-wide rules (immutable migrations, golden rules).

## Architecture: Domain Clusters + Vertical Slices

The backend is a **Modular Monolith** organized as **domain clusters**, each containing **vertical-slice features**. Controllers are **separated from domain code** and live under `src/api/` by audience.

```
src/
├── api/                      ← HTTP layer (thin controllers, audience-scoped)
│   ├── client/               ← Website client-portal controllers
│   ├── dashboard/            ← Admin controllers
│   ├── mobile/{client,employee}/
│   └── public/               ← Unauthenticated (webhooks, healthcheck)
├── modules/                  ← Domain code (clusters of vertical slices)
│   ├── ai/                   bookings/   comms/        dashboard/
│   ├── finance/              identity/   integrations/ media/
│   ├── ops/                  org-config/ org-experience/
│   ├── people/               platform/
├── infrastructure/           ← Shared tech: database, cache, queue, mail, storage, ai, events
├── common/                   ← Guards, filters, interceptors, pipes, base events
├── config/                   app.module.ts                main.ts
└── prisma/schema/            ← One .prisma file per cluster (immutable migrations)
```

### Domain clusters (authoritative — not the old "one module per domain")

| Cluster | Slices inside |
|---|---|
| `identity/` | login, logout, refresh-token, get-current-user, client-auth, otp, users, roles, casl |
| `people/` | clients, employees |
| `bookings/` | create-/cancel-/confirm-/check-in-/reschedule-/complete-/no-show-/expire-booking, check-availability, create-zoom-meeting, retry-zoom-meeting |
| `finance/` | payments, moyasar-api, moyasar-webhook, refunds, coupons, bank-transfer-upload |
| `comms/` | notifications, fcm-tokens, email-templates, send-email, send-sms, send-push, org-sms-config, sms-dlr, contact-messages, chat |
| `ai/` | chatbot RAG (streaming), knowledge-base, pgvector embeddings, semantic-search |
| `media/` | uploads, MinIO presigned URLs |
| `ops/` | health-check, cron-tasks (BullMQ), generate-report, log-activity |
| `org-config/` | branches, categories, departments, business-hours |
| `org-experience/` | branding, intake-forms, ratings, services, org-settings |
| `integrations/` | zoom (encrypted creds get/upsert/test) |
| `platform/` | problem-reports |
| `dashboard/` | get-dashboard-stats |

### Vertical slice anatomy

Each use case is a self-contained folder:

```
modules/bookings/create-booking/
├── create-booking.dto.ts          ← class-validator input shape
├── create-booking.handler.ts      ← @Injectable class with execute(command)
└── create-booking.handler.spec.ts ← colocated unit tests
```

- **Handler, not Service.** The pattern is `XxxHandler` with a single `execute()` method — one slice, one use case.
- **Command type** extends the DTO with decoded values (e.g., `scheduledAt: Date`) and caller identity (`userId`) where needed. Controllers convert DTO → Command.
- **Cross-slice calls:** handlers may inject other handlers directly (`GetBookingSettingsHandler`, `PriceResolverService`). Cross-**cluster** calls go through published handlers/services from that cluster's module exports.
- **Events live in `<cluster>/events/`** as typed event classes extending `BaseEvent` (see [src/common/events/base-event.ts](src/common/events/base-event.ts)). Handlers emit; cross-cluster reaction handlers (e.g., [payment-completed-handler](src/modules/bookings/payment-completed-handler/)) subscribe.
- **Shared helpers** inside a cluster sit at the cluster root (e.g., [booking-lifecycle.helper.ts](src/modules/bookings/booking-lifecycle.helper.ts)).
- **No generic `*.repository.ts`** — handlers use `PrismaService` directly from [infrastructure/database](src/infrastructure/database/).

### Controllers live in `src/api/`, not inside modules

Controllers are grouped **by audience** (`dashboard/`, `mobile/client/`, `mobile/employee/`, `public/`). A cluster may use several controllers split by cohesive capability (for example `people-clients.controller.ts` and `people-employees.controller.ts`); keep route paths, guards, audit metadata and upload limits unchanged when splitting. Register each controller once in its owning module or an audience API module when it needs several clusters. They:

1. Apply guards (`JwtGuard`, `CaslGuard`) and extract `@UserId()` where needed.
2. Inject handlers from `src/modules/...` and call `handler.execute({ ...dto })`.
3. Do **no business logic** — if you're writing an `if` for domain rules in a controller, it belongs in a handler.

When adding an endpoint: add or extend the slice in `src/modules/<cluster>/<use-case>/`, then wire it in the matching controller under `src/api/<audience>/`. Extend the appropriate capability controller or split a large controller rather than enforcing one file per cluster.

### Infrastructure vs modules

`src/infrastructure/` holds technology adapters (Prisma, BullMQ queues, Redis cache, SMTP/mail, MinIO storage, embeddings). Domain modules depend on infrastructure, never the reverse. Don't put tech concerns (queue definitions, mail transports) inside a cluster.

### Prisma schema is split per cluster

[prisma/schema/](prisma/schema/) has roughly one `.prisma` file per cluster (`bookings.prisma`, `finance.prisma`, etc.) plus `main.prisma` for generator/datasource. Two deviations: the `org-config` and `org-experience` clusters share a single `organization.prisma`, and the `integrations` cluster has no schema file (it owns no tables). Keep model ownership aligned with cluster boundaries.

## Adding work — decision tree

1. **New endpoint on existing use case?** Edit the handler + wire the controller method.
2. **New use case in existing cluster?** Create `modules/<cluster>/<verb-noun>/` with dto + handler + spec, register in `<cluster>.module.ts`, expose through the audience controller.
3. **New domain?** Decide if it fits an existing cluster. Prefer extending a cluster over creating a new one. A new cluster needs: folder under `modules/`, its own `*.module.ts`, a `prisma/schema/<cluster>.prisma` if it owns tables, and at least one controller under `src/api/<audience>/`.
4. **Cross-cluster reaction?** Emit an event from the source cluster; add a handler folder in the consuming cluster (e.g., `payment-completed-handler/`).

## Commands (from `apps/backend/`)

```bash
npm run dev                          # Watch mode, :5200
npm run typecheck                    # tsc --noEmit
npm run test                         # Jest unit tests
npm run test:cov                     # Coverage (thresholds: 70% branch, 80% fn, 88% line/stmt)
npm run test:e2e                     # E2E (test/jest-e2e.json)
npx jest path/to/file.spec.ts        # Single test file
npx jest -t "partial test name"      # By test name
npm run prisma:migrate               # Apply pending migrations (never `db push`)
npm run seed                         # Seed demo data
npm run prisma:studio                # GUI
npm run openapi:build-and-snapshot   # Rebuild openapi.json snapshot — commit alongside any endpoint change
```

## Test factories (MNT-25)

New backend specs must build Prisma doubles and entity rows from
[`test/factories/`](test/factories/index.ts). Do not add another ad-hoc
`const prisma = { booking: { findFirst: jest.fn() } }` or a copy-pasted
`mockBooking` literal. Existing specs are migrated only when touched.

- **`createPrismaMock(config, extras?)`** — a typed `PrismaClient` double.
  Only the models/operations you pass exist. Any other call throws
  `unexpected Prisma call: <model>.<method>` (or `$queryRaw` / `$executeRaw`)
  instead of silently resolving `undefined`, so an accidental dependency fails
  the test. Method names are checked against the generated Prisma client; a
  misspelt/nonexistent model or method name is a TypeScript error. Configured
  values become `jest.fn().mockResolvedValue(value)`; pass a `jest.fn()`
  yourself when a spec needs `mockResolvedValueOnce`, `mockImplementation`, or
  call assertions. Unconfigured calls throw synchronously, so assert them with
  `expect(() => ...).toThrow(...)`.
- **`buildBooking(overrides?)`**, **`buildInvoice(overrides?)`**,
  **`buildPayment(overrides?)`** — valid rows of the real Prisma types with
  deterministic defaults. Amounts are `Prisma.Decimal` in integer halalas (the
  schema contract), dates are fixed UTC instants, and every builder accepts a
  `Partial<T>` override.

```ts
import { buildBooking, createPrismaMock } from '../../../../test/factories';

const prisma = createPrismaMock({
  booking: { findFirst: buildBooking({ id: 'bk-1', status: 'CONFIRMED' }) },
  invoice: { findFirst: null },
});
prisma.booking.findFirst.mockResolvedValue(null); // typed Jest mock
expect(() => prisma.booking.findMany()).toThrow('unexpected Prisma call: booking.findMany');
```

```ts
import { Prisma } from '@prisma/client';
import { buildInvoice } from '../../../../test/factories';

const invoice = buildInvoice({ status: 'PAID', total: new Prisma.Decimal(15_000) });
```

```ts
import { buildPayment } from '../../../../test/factories';

const payment = buildPayment({ status: 'COMPLETED', method: 'CASH' });
```

## Comms cluster — SMS

- **SMS uses a single provider** (Unifonic or Taqnyat) configured via `/settings/sms`.
- Dispatch always goes through `SmsProviderFactory.resolve()` — **no tenant argument** (the `forCurrentTenant(orgId)` variant is gone). Never construct an adapter manually from a handler.
- Credentials are AES-256-GCM encrypted with `SMS_PROVIDER_ENCRYPTION_KEY` and `DEFAULT_ORG_ID` as AAD (single-tenant) — a DB dump alone cannot decrypt without the encryption key.
- DLR webhooks (`POST /api/v1/public/sms/webhooks/:provider`) follow the three-stage flow: config lookup → signature verify → mutation.
- The `GetOrgSmsConfigHandler` NEVER returns `credentialsCiphertext` or `webhookSecret` — the dashboard form is write-only.

## AI cluster (`src/modules/ai/`)

- **ChatAdapter uses OpenRouter only** via encrypted singleton config, not Anthropic SDK directly. The official OpenRouter URL is `https://openrouter.ai/api/v1` with pinned default/curated model `deepseek/deepseek-v4-flash-0731`. `OPENAI_API_KEY` remains embeddings-only.
- **Prompt structure in `chat-completion.handler.ts`:** system + KB context first, user message last — this is the correct ordering for any cache-friendly model. Do not rearrange.
- **To enable Anthropic native prompt caching** (cache_control breakpoints, ~10× cheaper reads): requires switching ChatAdapter from OpenRouter to `@anthropic-ai/sdk` directly. This is an intentional future decision, not an oversight.
- **Semantic search** (`semantic-search.handler.ts`) uses `pgvector` via `PrismaService.$queryRaw`. Always pass `topK` to limit chunks; default is 5.


## Platform transactional emails (`infrastructure/mail/PlatformMailerService`)

- **Resend SDK** sends transactional emails (OTP login currently the only template).
- Configured via `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_REPLY_TO` in `.env`. Missing key in dev = warn + skip; in production throws on startup.
- Templates live under `infrastructure/mail/templates/` — one file per email type, each exporting a typed `Vars` interface and a builder function returning `{ subjectAr, subjectEn, html }`.
- All templates are bilingual AR+EN via `bilingualLayout()` in `templates/shared.ts`. Use `escapeHtml()` for any user-supplied string interpolated into HTML — it is the single XSS guard.

## Integrations cluster (`modules/integrations/`)

- **Zoom** (`modules/integrations/zoom/`) owns the encrypted-credentials lifecycle: get/upsert/test of `accountId`, `clientId`, `clientSecret`. Credentials are AES-256-GCM encrypted with `DEFAULT_ORG_ID` as AAD (single-tenant) — the `Get*` handler never returns ciphertext.
- The bookings cluster (`bookings/create-zoom-meeting/`, `bookings/retry-zoom-meeting/`) **consumes** integrations via `ZoomMeetingService`. Never reach into Zoom credentials from a booking handler — go through the integrations slice.
- Public branding read endpoints are not in this cluster: the slice is `modules/org-experience/branding/` and the controller is `src/api/public/branding.controller.ts`.

## Conventions that catch new contributors

- **Read the "Operational safety rules" section in [../../CLAUDE.md](../../CLAUDE.md) / [../../AGENTS.md](../../AGENTS.md) before touching anything in this app.** They name the load-bearing identifiers (`DEFAULT_ORG_ID`, `PLATFORM_SETTINGS_KEY`, `DEFAULT_VAT_RATE`, SMS factory, comms staff guards). Breaking one is an incident, not a style issue.
- **Single-tenant deployment.** Sawa runs as a single-tenant deployment. The old request-scoping guards and helpers from the original codebase were removed in the single-tenant cleanup. Handlers no longer carry an `organizationId` filter. Encryption AAD for provider credentials uses a static `DEFAULT_ORG_ID` constant (`apps/backend/src/common/constants.ts`).
  - `organizationId` columns still exist in `apps/backend/prisma/schema/*.prisma` for legacy rows and for the comms event payloads — that is not a licence to re-add tenant scoping. Do not drop the column from money/booking/comms events before the staff guards in `src/modules/comms/events/` stop reading it.
  - **Never change `DEFAULT_ORG_ID`**: every encrypted provider credential (Zoom, SMS, Email, Moyasar, AI) is bound to it as AES-256-GCM AAD, so a different value makes the stored ciphertext undecryptable.
  - `DEFAULT_VAT_RATE = 0` in `src/modules/finance/create-invoice/create-invoice.handler.ts` is intentional (owner-confirmed). Never pin a percentage such as 15% in copy, Swagger, or fallbacks.
  - `src/modules/finance/moyasar-webhook/`, `src/modules/finance/refund-payment/`, and `src/modules/bookings/create-booking/` are owner-only surfaces: no cleanliness refactors without approval, tests, and a Moyasar sandbox run. Never run `apps/backend/scripts/billing/*` on a live database.
- **One handler = one public method (`execute`).** Don't add `executeVariant()`; create a new slice.
- **Tests colocated as `*.handler.spec.ts`** next to the handler, not in a parallel `test/` tree.
- **Payments, auth, and migrations are owner-only** (see root CLAUDE.md "Security Sensitivity Tiers").
- **Migrations are immutable** — never edit or squash existing ones; add a new migration instead.

## Client Auth (Phase 3 — separate token namespace)

Client auth (website users) is **fully isolated** from admin JWT auth:

| | Admin/Dashboard JWT | Client JWT |
|---|---|---|
| Namespace claim | `role`, `permissions` | `client` namespace via `aud` or custom claim |
| Secret | `JWT_ACCESS_SECRET` | `JWT_CLIENT_ACCESS_SECRET` |
| Guard | `JwtGuard` + `CaslGuard` | `ClientSessionGuard` |
| Token delivery | `Authorization: Bearer` | `httpOnly cookie` (XSS-safe) |
| Stored in | Memory/API calls | Browser cookie jar |

**Password policy:** minimum 8 chars, at least 1 uppercase letter, at least 1 digit.

**Login modes:**
- **Password login** — primary path. Client submits phone + password → `POST /api/v1/public/auth/login`.
- **OTP-only login** — escape hatch for clients who forgot password. Uses existing `CLIENT_LOGIN` purpose via `POST /api/v1/public/otp/request` + `verify`. No password required.


## API Documentation (Standard level)

Every HTTP endpoint in `src/api/**` MUST have:

- `@ApiTags('<Audience> / <Cluster>')` on the controller — tag list is closed, see [spec](../../docs/superpowers/specs/2026-04-17-api-documentation-design.md#audience--cluster-tag-map).
- `@ApiOperation({ summary })` — English, imperative ("Create a booking").
- `@ApiStandardResponses()` from `src/common/swagger` plus endpoint-specific success/404 responses.
- `@ApiParam`/`@ApiQuery` on every route/query parameter.

Every DTO used as `@Body` or `@Query`:
- `@ApiProperty({ description, example })` on required fields.
- `@ApiPropertyOptional({ description, example })` on optional fields.

Regenerate the OpenAPI snapshot after any change:

    npm run openapi:build-and-snapshot

Commit `apps/backend/openapi.json` alongside the endpoint change — CI fails if the snapshot drifts from source.


## Clinic catalog invariants

[Canonical clinic/service contract](../../docs/architecture/clinic-service-booking-contract.md)

Category handlers own kind/mode validation and internal-service lifecycle. Keep public employee list/detail opt-in behavior consistent. Do not convert booking mode or migrate service bindings implicitly. Schema changes are additive and API changes require OpenAPI sync.
