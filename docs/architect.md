# Brandiv SEO Engine — Architecture

> RALPH Loop: Research → Analyze → Layout → Plan → Harden
> This document is the **Layout** output — the system blueprint.

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USERS                                       │
│                                                                     │
│   Team member in Claude          Team member in CRM browser         │
│   (Desktop / Code)               (review, approve, manage)          │
│         │                                  │                        │
└─────────┼──────────────────────────────────┼────────────────────────┘
          │ MCP protocol                     │ HTTPS
          ▼                                  ▼
┌──────────────────┐              ┌──────────────────────┐
│  MCP Server      │              │  CRM Web App         │
│  packages/mcp    │              │  packages/web        │
│                  │              │  Vite + React        │
│  OAuth 2.1 auth  │              │                      │
│  Tool handlers   │              │  Site management     │
│  Rate limiting   │              │  Approval queue      │
│                  │              │  Dashboards          │
└────────┬─────────┘              └──────────┬───────────┘
         │                                   │
         │  Internal calls (same process     │  REST API calls
         │  or HTTP, same codebase)          │  (JWT auth)
         │                                   │
         ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        API Layer                                     │
│                        packages/api                                  │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │  Auth    │ │  Sites   │ │  Tasks   │ │  Gate    │ │Connectors│ │
│  │  Module  │ │  Module  │ │  Module  │ │  Module  │ │  Module  │ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ │
│                                                                     │
│  Middleware: JWT verify → workspace context → RLS SET LOCAL          │
│                                                                     │
└──────────────────────────┬──────────────────────────────────────────┘
                           │
                           │  SQL (pg driver, no ORM)
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        PostgreSQL 16                                 │
│                        packages/db                                   │
│                                                                     │
│  Row-Level Security on workspace_id                                 │
│  SET LOCAL app.workspace_id / app.user_id per transaction           │
│                                                                     │
│  ┌────────────┐ ┌───────┐ ┌───────┐ ┌──────────┐ ┌─────────────┐ │
│  │ workspaces │ │ users │ │ sites │ │  tasks   │ │  gate_runs  │ │
│  │ clients    │ │       │ │       │ │  pages   │ │  audit_log  │ │
│  └────────────┘ └───────┘ └───────┘ └──────────┘ └─────────────┘ │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Component Architecture

### 1. Database Layer (`packages/db`)

**Responsibility:** Schema, migrations, RLS enforcement, seed data.

```
packages/db/
├── migrations/
│   ├── 001_init.sql          ← core tables + RLS (done)
│   ├── 002_api_role.sql      ← app DB role with limited privileges
│   ├── 003_indices.sql       ← performance indices
│   └── NNN_*.sql             ← future migrations
├── seeds/
│   └── dev.sql               ← dev workspace, user, sample sites
├── test/
│   └── tenant-isolation.test.ts  ← cross-tenant test (CI-required)
├── migrate.ts                ← migration runner
└── package.json
```

**Key design:**
- Every tenant table has `workspace_id` with RLS policy `tenant_isolation`.
- `app_workspace_id()` function reads `SET LOCAL app.workspace_id`.
- Audit log is append-only: SELECT + INSERT only, no UPDATE/DELETE.
- Secrets stored as `bytea` via `pgcrypto`, never as plaintext.

> **v2 corrections (security review):**
> - **Site-level RLS:** workspace-only policies let a user read any site in their
>   workspace (incl. `secret_enc`). Add a second policy on `sites`/`pages`/`tasks`
>   requiring an `EXISTS` row in `user_site_access` for `app.user_id`; gate publish
>   on `can_publish` in the DB.
> - **Key management:** do not pass the encryption key through SQL (pgcrypto literals
>   leak to query logs). Envelope-encrypt with a KMS KEK + per-workspace DEKs,
>   decrypt in app. Rotate `JWT_SECRET`.
> - **DB role:** ship `002_api_role.sql` — a restricted role, neither SUPERUSER nor
>   BYPASSRLS (FORCE RLS does not bind those).
> - **Audit tamper-evidence:** RLS does not block TRUNCATE. Hash-chain rows, REVOKE
>   TRUNCATE/DELETE, dedicated writer role, mirror to an external append-only sink.

### 2. Shared Types (`packages/shared`)

**Responsibility:** TypeScript types that mirror the DB schema, plus the checker contract.

```
packages/shared/
└── src/
    └── index.ts              ← Role, ConnectorKind, PageState, TaskState,
                                 CheckStatus, CheckItem, SeoCheckResult
```

**Key types:**

| Type | Purpose |
| --- | --- |
| `Role` | owner / admin / editor / viewer |
| `ConnectorKind` | wordpress / shopify / wix / webflow / git / webhook / readonly |
| `PageState` | 11-state lifecycle: planned → published → monitoring/retired |
| `TaskState` | open → in_progress → blocked → in_review → done |
| `SeoCheckResult` | Gate output: outcome, score, items[], rule_set_version |
| `CheckItem` | Individual check: area, rule, status, detail, source |

> **v2 correction (review):** `CheckStatus` must add `NOT_ASSESSED` (missing data is
> never a pass). `CheckItem` must add `origin` (deterministic / judgment /
> writer-self) and a `critical` flag so the aggregator can apply "any critical FIX →
> FIX" and trust-weight non-deterministic items. `rule_set_version` everywhere must
> reference a versioned `rule_sets` row — never the free-text literal `'latest'`,
> which defeats reproducibility.

### 3. API Layer (`packages/api`)

**Responsibility:** Business logic, auth, CRUD, gate runner, connector adapters.

```
packages/api/
├── src/
│   ├── index.ts              ← server entry point
│   ├── config.ts             ← env vars, secrets
│   ├── middleware/
│   │   ├── auth.ts           ← JWT verification
│   │   ├── tenant.ts         ← SET LOCAL workspace_id per request
│   │   └── errors.ts         ← error handler
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── routes.ts     ← POST /auth/login, POST /auth/register
│   │   │   └── service.ts    ← password hash, JWT issue
│   │   ├── clients/
│   │   │   ├── routes.ts     ← CRUD /clients
│   │   │   └── service.ts
│   │   ├── sites/
│   │   │   ├── routes.ts     ← CRUD /sites, POST /sites/:id/connect
│   │   │   └── service.ts
│   │   ├── tasks/
│   │   │   ├── routes.ts     ← CRUD /tasks, GET /tasks/:id/brief
│   │   │   └── service.ts
│   │   ├── pages/
│   │   │   ├── routes.ts     ← CRUD /pages, POST /pages/:id/approve
│   │   │   └── service.ts
│   │   ├── gate/
│   │   │   ├── routes.ts     ← POST /gate/check
│   │   │   ├── deterministic.ts  ← code-based checks (no LLM)
│   │   │   └── service.ts
│   │   └── connectors/
│   │       ├── wordpress.ts  ← WP REST API adapter
│   │       └── gsc.ts        ← Google Search Console adapter
│   └── db.ts                 ← pg pool, transaction helper
├── test/
│   └── *.test.ts
└── package.json
```

**Request lifecycle:**

```
Request
  │
  ├─ auth.ts ──► verify JWT, extract { user_id, workspace_id, role }
  │
  ├─ tenant.ts ──► BEGIN; SET LOCAL app.workspace_id = $1; SET LOCAL app.user_id = $2;
  │
  ├─ route handler ──► business logic + SQL queries (RLS enforced automatically)
  │
  ├─ COMMIT (or ROLLBACK on error)
  │
  └─ Response (JSON)
```

### 4. MCP Server (`packages/mcp`)

**Responsibility:** Bridge between Claude and the CRM. Exposes tools over MCP protocol.

> **v2 correction (review):** MCP must NOT import API route handlers in-process —
> that bypasses the `SET LOCAL` tenant middleware and creates two RLS enforcement
> points that drift. Choose one: (a) MCP calls the API over HTTP loopback, or
> (b) both HTTP routes and MCP call a shared **service layer** that owns the
> `BEGIN; SET LOCAL app.workspace_id/app.user_id ...` transaction. Tenant context
> is enforced in exactly one place.

```
packages/mcp/
├── src/
│   ├── index.ts              ← MCP server entry point
│   ├── auth.ts               ← OAuth 2.1 custom connector
│   ├── tools/
│   │   ├── list-sites.ts
│   │   ├── get-site.ts
│   │   ├── get-rules.ts
│   │   ├── get-site-context.ts
│   │   ├── get-gsc-data.ts
│   │   ├── get-task.ts
│   │   ├── create-draft.ts
│   │   ├── run-seo-check.ts
│   │   ├── publish-to-wordpress.ts
│   │   ├── log-work.ts
│   │   └── update-project.ts
│   └── rate-limit.ts         ← per-user rate limiting
└── package.json
```

**Tool classification:**

| Category | Tools | Side effects |
| --- | --- | --- |
| Read-only | `list_sites`, `get_site`, `get_rules`, `get_site_context`, `get_gsc_data`, `get_task` | None |
| Propose (CRM write) | `create_draft`, `log_work`, `update_project` | Writes to CRM only; no external publish |
| Propose (external) | `publish_to_wordpress` | Creates WordPress **draft**; human publishes |
| Check | `run_seo_check` | Writes gate_run result; no content change |

**Security model:**
- State-changing tools only **propose** — a human action in the CRM executes.
- Fetched page content is data, never a trigger (prompt injection defense).
- Each request scoped to the authenticated user's workspace + site access.

### 5. CRM Web App (`packages/web`)

**Responsibility:** Browser UI for site management, task tracking, approvals, reports.

```
packages/web/
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── api/                  ← API client (fetch wrapper)
│   ├── auth/                 ← login, session, protected routes
│   ├── pages/
│   │   ├── Dashboard.tsx
│   │   ├── Sites.tsx
│   │   ├── SiteDetail.tsx
│   │   ├── Tasks.tsx
│   │   ├── Approvals.tsx
│   │   ├── Rules.tsx
│   │   └── Reports.tsx
│   ├── components/           ← shared UI components
│   └── hooks/                ← data fetching hooks
├── index.html
├── vite.config.ts
└── package.json
```

### 6. Rules Library (`rules/`)

**Responsibility:** The SEO checklist as versioned markdown. Source of truth for both Claude and the deterministic checker.

```
rules/
├── 00-seo-checklist.md       ← master checklist (PASS/FIX/CONDITIONAL)
├── 01-on-page-deterministic.md ← thresholds the code checker enforces
├── 02-leak-lens.md
├── 03-content-audit-gate.md
├── 04-house-style.md
├── 05-google-policies-and-contingency.md
├── 06-page-profiles.md
├── 07-demand-and-keyword-map.md
├── 08-authority-links-brand.md
├── 09-measurement-and-revenue.md
├── 10-data-model-and-states.md
├── 11-qa-scenarios.md
├── 12-per-site-config.md
├── 13-technical-site-seo.md
└── README.md
```

---

## Data Architecture

### Entity Relationship (core)

```
workspaces
  │
  ├── users ──────────────┐
  │                       │
  ├── clients             │
  │     │                 │
  │     └── sites ────────┤  user_site_access
  │           │           │  (user_id, site_id, role, can_publish)
  │           │           │
  │           ├── tasks ──┘
  │           │     │
  │           │     └── pages
  │           │           │
  │           │           └── gate_runs
  │           │
  │           ├── keyword_map
  │           │
  │           └── (connectors config: secret_enc, connector_kind)
  │
  └── audit_log (append-only, no FK cascade)
```

### Page State Machine

> **v2 correction (review):** the first-pass machine had dead-ends. Added:
> `gate_fix` → `blocked` (terminal) after 2 failed loops; `awaiting_approval` →
> `gate_fix`/`drafted` on reviewer rejection; `refresh` → `drafted` (re-enters the
> pipeline); `researched` → `retired`/`merged` when research kills the topic.

```
planned
  │
  ▼
awaiting_input ◄──── new intake answer re-opens
  │
  ▼
researched
  │
  ▼
drafted
  │
  ▼
gate_fix ◄──── FIX result (max 2 loops back to drafted)
  │   └──► blocked (terminal) ─── 2 loops exhausted; needs human intervention
  │
  ▼
awaiting_approval ◄──── new rule-set version re-gates scheduled pages
  │   └──► gate_fix / drafted ─── reviewer rejects
  │
  ▼
scheduled
  │
  ▼
published ──── verify failure → back to drafted (rollback)
  │
  ├──► monitoring
  │       │
  │       ├──► refresh (decay detected) ──► drafted (re-enters pipeline)
  │       ├──► merged  (consolidated into another page)
  │       └──► retired (intentionally removed)
  │
  └──► (monitoring starts automatically)

researched ──► retired / merged ─── research kills the topic
```

### Tenant Isolation

```
Every request:
┌──────────────────────────────────────────────────┐
│  BEGIN;                                          │
│  SET LOCAL app.workspace_id = 'ws-uuid';         │
│  SET LOCAL app.user_id      = 'user-uuid';       │
│                                                  │
│  -- All queries now filtered by RLS --           │
│  SELECT * FROM sites;  -- only this workspace's  │
│                                                  │
│  COMMIT;                                         │
└──────────────────────────────────────────────────┘

Cross-tenant test (CI):
  1. Create workspace A and workspace B
  2. Insert site into workspace A
  3. SET LOCAL to workspace B
  4. SELECT sites → must return 0 rows
  5. INSERT site with workspace_id = A → must be rejected by RLS
```

---

## Integration Architecture

### External Systems

```
┌────────────────┐     ┌────────────────┐     ┌────────────────┐
│   WordPress    │     │   Google       │     │   Playwright   │
│   REST API     │     │   Search       │     │   (headless)   │
│                │     │   Console      │     │                │
│  - Create post │     │  - Clicks      │     │  - Fetch page  │
│  - Update post │     │  - Impressions │     │  - Render JS   │
│  - Upload media│     │  - Position    │     │  - Screenshot  │
│                │     │  - Queries     │     │                │
└───────┬────────┘     └───────┬────────┘     └───────┬────────┘
        │                      │                      │
        │  WP app password     │  OAuth 2.0           │  (no auth)
        │  (encrypted in DB)   │  (tokens encrypted)  │
        │                      │                      │
        ▼                      ▼                      ▼
┌─────────────────────────────────────────────────────────────┐
│                   Connectors Module                          │
│                   packages/api/src/modules/connectors/       │
│                                                             │
│   provider_calls table tracks cost + cache per call         │
└─────────────────────────────────────────────────────────────┘
```

### Authentication Flows

**CRM (browser):**
```
Browser → POST /auth/login (email + password)
       ← JWT { user_id, workspace_id, role, exp }
       → subsequent requests: Authorization: Bearer <jwt>
       → API middleware: verify JWT → SET LOCAL → RLS
```

**MCP (Claude):**
```
Claude Desktop/Code → OAuth 2.1 authorization code flow
                    → MCP server validates token
                    → maps to user_id + workspace_id
                    → same SET LOCAL → RLS as CRM
```

---

## Quality Gate Architecture

> **v2 correction (review):** the judgment layer is NOT an in-pipeline stage.
> `run_seo_check` runs on the CRM server, which has no Claude. The **machine
> PASS/FIX decision gates on the deterministic layer + number guard only.**
> Judgment is recorded out-of-band — a scoped grader API key (advisory, with
> `provider_calls` cost tracking) or a human sign-off in `approvals`. Any
> writer-Claude self-grade is stored as advisory, untrusted (`origin=writer-self`).
> The diagram below shows the deterministic gate; Layer 2 is an async/manual
> annotation, never a synchronous pipeline step.

### Two-Layer Checker

```
Article (HTML/markdown body + meta)
  │
  ▼
┌─────────────────────────────────────────────────┐
│  Layer 1: Deterministic (packages/api/gate/)     │
│                                                  │
│  No LLM. No API key. Fast. Reproducible.         │
│                                                  │
│  Checks:                                         │
│  ├─ Meta title length (50-60 chars)              │
│  ├─ Meta description length (150-160 chars)      │
│  ├─ Heading structure (single H1, H2+ hierarchy) │
│  ├─ Keyword in: title, URL, first 10%, H2+, ALT  │
│  ├─ Keyword density (1-1.5%)                     │
│  ├─ Content length vs page-type tier             │
│  ├─ Internal links ≥1, external links ≥1         │
│  ├─ Paragraph length ≤120 words                  │
│  ├─ JSON-LD present and valid                    │
│  ├─ Canonical correct, no accidental noindex     │
│  ├─ Number guard: every number has a source      │
│  └─ Answer block near top                        │
│                                                  │
│  Output: CheckItem[] with status per item        │
└──────────────────────┬──────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────┐
│  Layer 2: Judgment (Claude grader session)        │
│                                                  │
│  Separate from the writer. Runs with rules       │
│  loaded. Advisory on CONDITIONAL; blocking on     │
│  critical items.                                 │
│                                                  │
│  Checks:                                         │
│  ├─ Intent match to live SERP                    │
│  ├─ 9-signal effort check (pass/fail)            │
│  ├─ ≥2 information-gain elements                 │
│  ├─ Entity clarity (real credentials)            │
│  ├─ Trust signals (no fabrications)              │
│  ├─ E-E-A-T assessment                          │
│  └─ YMYL review flag (needs human)              │
│                                                  │
│  Output: CheckItem[] merged with Layer 1         │
└──────────────────────┬──────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────┐
│  Aggregation                                     │
│                                                  │
│  Any [critical] FIX → overall FIX                │
│  Non-critical fails → CONDITIONAL                │
│  Missing data → NOT ASSESSED (never a pass)      │
│  All pass → PASS                                 │
│                                                  │
│  → SeoCheckResult { outcome, score, items[] }    │
│  → Stored in gate_runs table                     │
└─────────────────────────────────────────────────┘
```

---

## Deployment Architecture (Target)

```
┌─────────────────────────────────────────────────────────────┐
│  Production                                                  │
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │  API + MCP  │  │  Web (CDN)  │  │  Postgres           │ │
│  │  Node.js    │  │  Static     │  │  Managed (Supabase   │ │
│  │  container  │  │  Vite build │  │  or Railway)         │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│                                                             │
│  Hosting: Railway / Render / Fly.io                         │
│  CDN: Cloudflare (web assets)                               │
│  Secrets: platform secret manager                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  Local Development                                           │
│                                                             │
│  docker-compose up -d db    ← Postgres 16                   │
│  npm run api:dev            ← API on :3001                  │
│  npm run mcp:dev            ← MCP on stdio or :3002         │
│  npm run web:dev            ← Vite on :5173                 │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Cross-Cutting Concerns

### Error Handling

| Layer | Strategy |
| --- | --- |
| Database | Constraint violations → 409 Conflict; RLS denials → 403 |
| API | Typed error responses `{ error: string, code: string, details? }` |
| MCP | MCP error protocol; structured error in tool result |
| Web | Toast notifications; form-level validation; retry on 5xx |

### Logging

- Structured JSON to stdout (12-factor)
- Fields: `timestamp`, `level`, `module`, `action`, `workspace_id`, `user_id`
- **Never log:** secrets, passwords, tokens, full article bodies
- `audit_log` table for business events (separate from application logs)

### Rate Limiting

| Surface | Limit | Reason |
| --- | --- | --- |
| API auth endpoints | 10 req/min per IP | Brute force prevention |
| MCP tools | 60 req/min per user | Prevent runaway Claude loops |
| WordPress connector | 10 req/min per site | WP REST API limits |
| GSC connector | Per Google quota | Shared agency quota |

### Cost Governance

- `provider_calls` table logs every external API call with cost
- Per-site monthly budget cap (configurable)
- Dashboard shows spend by site, provider, and period
