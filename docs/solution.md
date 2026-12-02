# Brandiv SEO Engine — Solution Design

> RALPH Loop: Research → Analyze → Layout → Plan → Harden → (repeat)

---

## R — Research: Problem & Context

### What exists today

The Brandiv team uses Claude manually to write and audit SEO articles for client
sites. There is no shared system of record — rules live in people's heads,
WordPress credentials are passed around, and there is no programmatic gate
between "article written" and "article published." Work is not logged, quality
is inconsistent across team members, and there is no way to track whether
published articles stay compliant as Google's policies change.

### What we need

A single system that:

1. **Holds the truth** — client sites, SEO rules, keyword maps, credentials.
2. **Connects to Claude** — so a team member says "work on site X" and Claude
   has everything: rules, context, keyword targets, brand voice.
3. **Gates quality** — a deterministic + judgment checker that returns
   PASS / FIX / CONDITIONAL before anything can be published.
4. **Publishes safely** — draft-first to WordPress (and later other CMS
   platforms); a human reviews and publishes.
5. **Logs and monitors** — who did what, check results, rank/traffic trends,
   compliance drift.

### Constraints

| Constraint | Reason |
| --- | --- |
| No LLM/API key for deterministic checks | Cost, speed, reproducibility |
| Draft-first publish | Human review is non-negotiable |
| Tenant isolation at the data layer | Multi-workspace from day one |
| Never scrape Google SERPs | Policy compliance; use GSC for owned-site data |
| Secrets encrypted at rest, never logged | WordPress app passwords, Google tokens |
| Claude via MCP, not the API | The team works in Claude Desktop/Code, not via API |

---

## A — Analyze: Domain Decomposition

### Core domains

| Domain | Responsibility | Key entities |
| --- | --- | --- |
| **Identity & tenancy** | Workspaces, users, roles, site-level access | `workspaces`, `users`, `user_site_access` |
| **Client & site management** | Clients, sites, connector config, credentials | `clients`, `sites` |
| **Rules engine** | Versioned SEO rules as markdown, checklist definitions | `rule_sets`, rules library (`/rules`) |
| **Task & workflow** | Task briefs, page lifecycle (planned → published), intake requests | `tasks`, `pages`, `intake_requests` |
| **Quality gate** | Deterministic code checks + Claude judgment layer | `gate_runs`, `CheckItem[]`, `SeoCheckResult` |
| **Keyword intelligence** | Keyword map, clusters, SERP snapshots, demand signals | `keyword_map`, `serp_snapshots` |
| **Content & drafts** | Article body, metadata, schema markup, draft management | `pages` (body, slug, title, schema) |
| **Connectors** | WordPress publish, GSC/GA4 ingest, page fetch (Playwright) | `sites.connector_kind`, `sites.secret_enc` |
| **Measurement** | Search metrics, conversions, rank monitoring, decay detection | `search_metrics`, `conversions`, `backlinks` |
| **Audit & compliance** | Append-only audit log, policy watch, compliance sweep | `audit_log`, scheduled jobs |

### Data flow (happy path)

```
Team member in Claude
  │
  ├─ "work on site X, topic Y"
  │
  ▼
MCP server ──► get_task(id) ──► CRM returns Task Brief
  │                               (site, keyword, profile, rules, acceptance criteria)
  │
  ├─ get_rules(site) ──► versioned markdown
  ├─ get_site_context(site) ──► keyword map, voice, GSC data, internal links
  │
  ▼
Claude drafts article
  │
  ├─ create_draft(body, meta) ──► CRM stores draft (page state: "drafted")
  │
  ▼
run_seo_check(page_id)
  │
  ├─ Layer 1: Deterministic (CRM code) ──► meta length, heading structure, keyword density, links, schema
  ├─ Layer 2: Judgment (Claude grader, separate from writer) ──► intent match, effort, E-E-A-T
  │
  ├─ PASS ──► page state: "awaiting_approval"
  ├─ FIX  ──► page state: "gate_fix" (Claude fixes, re-checks, max 2 loops)
  └─ CONDITIONAL ──► page state: "awaiting_approval" with advisory items
        │
        ▼
  publish_to_wordpress(page_id) ──► WordPress DRAFT (not live)
        │
        ▼
  Human reviews in CRM ──► approves ──► published
        │
        ▼
  log_work + audit_log ──► monitoring begins
```

---

## L — Layout: Solution Components

### Component map

```
┌─────────────────────────────────────────────────────────────┐
│                        packages/web                          │
│           Vite + React CRM front end                         │
│  ┌────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐           │
│  │ Sites  │ │ Projects │ │ Rules  │ │ Reports  │           │
│  └────┬───┘ └────┬─────┘ └───┬────┘ └────┬─────┘           │
└───────┼──────────┼───────────┼───────────┼──────────────────┘
        │          │           │           │
        ▼          ▼           ▼           ▼
┌─────────────────────────────────────────────────────────────┐
│                        packages/api                          │
│           Node/TypeScript REST API                           │
│  ┌──────┐ ┌───────┐ ┌───────┐ ┌──────┐ ┌──────────────┐   │
│  │ Auth │ │ Sites │ │ Tasks │ │ Gate │ │ Connectors   │   │
│  └──────┘ └───────┘ └───────┘ └──────┘ └──────────────┘   │
└──────────────────────────┬──────────────────────────────────┘
                           │
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐
│ packages/db  │  │ packages/mcp │  │  packages/shared     │
│ Postgres     │  │ Hosted MCP   │  │  Types + checker     │
│ + RLS        │  │ server       │  │  contract            │
└──────────────┘  └──────────────┘  └──────────────────────┘
                         │
                         ▼
                  Claude Desktop / Code
```

### Package responsibilities

| Package | What it owns | Key dependencies |
| --- | --- | --- |
| `packages/shared` | TypeScript types, checker contract (`SeoCheckResult`, `CheckItem`), shared constants | None |
| `packages/db` | Postgres schema, migrations, RLS policies, seed data, cross-tenant test | `shared` |
| `packages/api` | REST API: auth (JWT), CRUD for clients/sites/tasks/pages, gate runner, connector adapters | `shared`, `db` |
| `packages/mcp` | MCP server: tools (`list_sites`, `get_rules`, `run_seo_check`, `publish_to_wordpress`, etc.), per-user auth | `shared`, `api` (internal calls) |
| `packages/web` | CRM UI: dashboards, site management, task board, approval queue, rule viewer, reports | `shared` |

---

## P — Plan: Build Phases

### Phase 1 — CRM core + sites (IN PROGRESS)

**Goal:** Auth, roles, clients, sites, database with tenant isolation.

| Deliverable | Status |
| --- | --- |
| Monorepo setup (npm workspaces, tsconfig) | Done |
| Shared types (`packages/shared`) | Done |
| Postgres schema + RLS + cross-tenant test | Done |
| Rules library (15 markdown files) | Done |
| Product plan doc | Done |
| API scaffolding (auth, clients, sites CRUD) | Not started |
| Web scaffolding (Vite + React, login, site list) | Not started |

### Phase 2 — MCP server + rules

**Goal:** Claude can connect and pull site context.

- Hosted MCP server with per-user OAuth 2.1
- Tools: `list_sites`, `get_site`, `get_rules`, `get_site_context`, `get_gsc_data`
- Rules served as versioned markdown over MCP

### Phase 3 — The checker

**Goal:** `run_seo_check` works end-to-end.

- Deterministic checker (code, no LLM): meta, headings, keywords, links, schema, number guard
- Judgment layer (Claude grader, separate session): intent, effort, E-E-A-T
- Gate result: PASS / FIX / CONDITIONAL with structured findings
- Fix loop: Claude addresses FIX items, re-checks (max 2 loops)

### Phase 4 — WordPress publish + logs

**Goal:** Full write path from Claude to WordPress draft.

- `create_draft`, `publish_to_wordpress` tools
- Approval queue in CRM UI
- `log_work`, activity feed, audit log entries
- Post-publish verify (Playwright fetch + re-check)

### Phase 5 — Stats & reports

**Goal:** Data-driven decisions.

- GSC/GA4 nightly ingest
- Site dashboards: rankings, traffic, conversions
- Client reports (exportable)
- Decay detection + refresh briefs

### Phase 6 — More connectors & automation

**Goal:** Scale beyond WordPress and manual triggers.

- Shopify, Wix, Webflow connectors
- Scheduled compliance sweeps
- Policy watch (daily Google policy page check)
- Update watch window (pause on core/spam updates)
- AI citation monitoring (monthly prompt runs per engine)

---

## H — Harden: Quality & Security Gates

### Security

| Control | Implementation |
| --- | --- |
| Tenant isolation | Postgres RLS on `workspace_id`; `SET LOCAL` per request; cross-tenant CI test |
| Secrets | `secret_enc` column (pgcrypto); never in logs, env, or Git |
| Auth | JWT with workspace + role claims; MCP uses OAuth 2.1 custom connector |
| Site-level access | `user_site_access` table; `can_publish` flag per user per site |
| Audit | Append-only `audit_log`; RLS allows SELECT + INSERT only |
| Prompt injection | MCP state-changing tools only propose; human executes; fetched content is data |

### Testing strategy

| Layer | What | Tool |
| --- | --- | --- |
| Unit | Shared types, checker logic, API route handlers | Vitest |
| Integration | API + Postgres (real DB, not mocks) | Vitest + docker-compose |
| Tenant isolation | Cross-tenant test: workspace A cannot read workspace B | Custom test in `packages/db` |
| E2E | CRM flows: login → create site → create task → check → approve | Playwright |
| MCP | Tool contract tests: each tool returns expected shape | Vitest |

### Observability

- Structured JSON logging (no secrets)
- `provider_calls` table for external API cost tracking
- Health endpoint on API and MCP server
- Error alerting (Phase 5+)

---

## RALPH Loop Iteration Plan

Each phase follows the RALPH loop:

1. **Research** — Read the rules files and product plan for the phase's scope.
2. **Analyze** — Break down into domains, identify dependencies and risks.
3. **Layout** — Design the components, API surface, and data model changes.
4. **Plan** — Write the task list with acceptance criteria.
5. **Harden** — Add tests, security review, and documentation before closing.

After each phase ships, the loop restarts for the next phase with lessons from
the previous one folded in.

---

## Key Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Monorepo | npm workspaces | Simple, no extra tooling; shared types via workspace links |
| Database | Postgres 16 + RLS | Tenant isolation at the data layer; no ORM, raw SQL migrations |
| API | Node/TypeScript, no framework initially | Start lean; Express/Fastify added when routing complexity warrants it |
| Auth | JWT (API) + OAuth 2.1 (MCP) | Standard, stateless; MCP requires OAuth per spec |
| Checker | Two-layer (code + Claude) | Deterministic checks are free and fast; judgment needs an LLM |
| Publish | Draft-first, always | Non-negotiable; prevents accidental live publishes |
| Rules | Versioned markdown in `/rules` | Human-readable, diffable, loadable by Claude and the checker |
| Connectors | WordPress first, others in Phase 6 | Covers the team's current sites |

---

## Review Findings v2 (RALPH loop — second iteration)

Three review agents stress-tested these docs (architecture, security, build plan).
The corrections below supersede the first-pass design where they conflict.

### R1 — The judgment layer is decoupled from the gate decision (CRITICAL)

All three reviews converged: `run_seo_check` is a server-side MCP tool and the CRM
server has no Claude (the team uses Claude via MCP, not the API). A synchronous
server tool **cannot** spawn a "separate grader session," so the two-layer
in-pipeline checker as originally drawn is infeasible.

**Correction:**
- The machine **PASS / FIX** decision gates on the **deterministic layer + number
  guard only**. These are the only automatic, reproducible checks.
- The judgment layer is recorded **separately**, by one of:
  - (a) a scoped server-side grader API key as its own advisory layer, with
    `provider_calls` cost tracking; or
  - (b) mandatory human sign-off recorded in an `approvals` row.
- Any writer-Claude self-assessment is stored as **advisory, untrusted** items
  tagged `source=writer-claude` — never gating.

### R2 — Site-level isolation must live in RLS, not just app code (CRITICAL)

Current policies enforce only `workspace_id = app_workspace_id()`. Nothing
references `user_site_access`, so a user can read **any** site in their workspace —
including `sites.secret_enc` (encrypted WP passwords). One forgotten app guard
leaks every client's credentials.

**Correction:** add a second RLS policy on `sites` / `pages` / `tasks` requiring an
`EXISTS` row in `user_site_access` matching `app.user_id`; gate publish on
`can_publish` in the DB, not only in app code. Defense in depth.

### R3 — Key management (CRITICAL)

One `SECRETS_ENCRYPTION_KEY` for all tenants in env, `JWT_SECRET=change-me`, and
pgcrypto keys passed as SQL literals leak into query logs. The least-privilege DB
role (`002_api_role.sql`) is unbuilt, so the API connects as owner.

**Correction:** envelope-encrypt with a KMS-held KEK + per-workspace DEKs; decrypt
in app (never pass the key through SQL); rotate `JWT_SECRET`; ship the restricted
DB role and verify it is neither SUPERUSER nor BYPASSRLS.

### R4 — One tenant-context enforcement point (HIGH)

If MCP imports API route handlers in-process it bypasses the `SET LOCAL` tenant
middleware → two RLS enforcement points that drift.

**Correction:** MCP calls the API over HTTP loopback (latency is irrelevant at 5
sites), **or** both HTTP routes and MCP call a shared service layer that owns the
`BEGIN; SET LOCAL ...` transaction. Enforce tenant context in exactly one place.

### R5 — Data-model lock-ins to fix now (HIGH)

- `sites.rule_set_version = 'latest'` and `gate_runs.rule_set_version` are free
  text, not FKs to a versioned `rule_sets` row — "latest" defeats the
  reproducibility the design claims. Pin to a versioned row.
- `pages.task_id` vs the spec's `pages.brief_id` — the page→brief link is already
  lost. Reconcile before Phase 3.

### R6 — Checker type contract gaps (MEDIUM)

- `CheckStatus` needs `NOT_ASSESSED` ("missing data → never a pass").
- `CheckItem` needs an `origin` field (deterministic / judgment / writer-self) and
  a `critical` flag so the aggregator can trust-weight and apply "any critical FIX
  → FIX."

### R7 — Audit log tamper-evidence (MEDIUM)

RLS denies UPDATE/DELETE but not TRUNCATE, and the app role self-reports `actor`.
Hash-chain rows (prev-hash), REVOKE TRUNCATE/DELETE, use a dedicated writer role,
mirror to an external append-only sink.

### R8 — Build in a walking skeleton first; spike the risky parts in week 1

The original phasing builds three phases of CRUD before any end-to-end value,
deferring the two riskiest unproven pieces (MCP OAuth connector + grader path) to
the back half.

**Correction:** after minimal auth + one seeded site, build a **walking skeleton**
— MCP exposing `get_rules` + `create_draft` + `run_seo_check` (deterministic only)
+ `publish_to_wordpress` (WP draft) — to prove the OAuth handshake, tool contract,
and publish path on a single-tenant path. **Spike MCP OAuth 2.1 and the grader
execution path in week 1.** See `progress.md` for the reordered phases.
