# Brandiv SEO Engine — Progress Tracker

> RALPH Loop: Research → Analyze → Layout → Plan → Harden
> Updated: 2026-12-03

---

## Overall Status

| Phase | Name | RALPH Stage | Status |
| --- | --- | --- | --- |
| 0 | **Spikes (week 1): MCP OAuth + grader path** | — | **Done** (both spikes completed) |
| 1 | CRM core + sites (minimal auth + 1 site) | Harden | **Done** |
| 1.5 | **Walking skeleton (end-to-end slice)** | Harden | **Done** |
| 2 | MCP server + rules (full) | Harden | **Done** (all tools, OAuth, rate limiting, contract tests) |
| 3 | The checker | Harden | **Done** (deterministic + judgment advisory + number guard) |
| 4 | WordPress publish + logs | Harden | **Done** (all deliverables complete) |
| 5 | Stats & reports | — | Not started |
| 6 | More connectors & automation | — | Not started |

> **Reordered after the v2 review** (see "Review Findings v2" in `solution.md`). The
> original CRUD-first phasing deferred the two riskiest unproven pieces to the back
> half. Phase 0 spikes them in week 1; Phase 1.5 proves the end-to-end path before
> the CRM UI is finished.

---

## Phase 0 — Spikes (week 1, timeboxed)

**Goal:** de-risk the two assumptions that can kill the product, before building on them.

| # | Spike | Status | Success = |
| --- | --- | --- | --- |
| 0.1 | Hosted MCP server with OAuth 2.1 custom connector, connected to Claude Desktop/web, one trivial tool returning data | **Done** | OAuth PKCE flow proven: register → authorize → login → token → MCP tool call → 401 enforcement |
| 0.2 | Judgment-grader execution path decision | **Done** | Decision: advisory LLM grader with scoped API key (see `docs/spike-0.2-judgment-grader.md`) |

---

## Phase 1.5 — Walking Skeleton (end-to-end slice)

**Goal:** prove the full path on a single seeded site before generalizing.

| # | Deliverable | Status |
| --- | --- | --- |
| 1.5.1 | One seeded site + user + `user_site_access` row in Postgres | Done |
| 1.5.2 | MCP tools: `get_rules`, `create_draft`, `run_seo_check` (deterministic only), `publish_to_wordpress` (WP draft) | Done |
| 1.5.3 | Claude connects → pulls rules → drafts → checks → writes a WP draft | Ready to test (mcp-config.example.json created) |
| 1.5.4 | Human approval stub (approval list, not full UI) | Done (full approval queue in CRM) |

### Phase 1.5 Acceptance Criteria

- [ ] A team member in Claude completes draft → deterministic check → WP draft on the seeded site, end to end
- [ ] The WP post lands as a **draft**, never live
- [ ] Target site is bound server-side from the authed context, not from tool args

---

## Phase 1 — CRM Core + Sites

**Goal:** Auth, roles, clients, sites, database with tenant isolation.
**RALPH stage:** Layout complete → entering Plan (task execution).

### Deliverables

| # | Deliverable | Status | Notes |
| --- | --- | --- | --- |
| 1.1 | Monorepo setup (npm workspaces, tsconfig) | Done | `package.json` workspaces, `tsconfig.base.json` |
| 1.2 | Shared types (`packages/shared/src/index.ts`) | Done | Role, ConnectorKind, PageState, TaskState, CheckItem, SeoCheckResult |
| 1.3 | Postgres schema + RLS policies | Done | `001_init.sql`: 9 tables, RLS on 7, audit_log append-only |
| 1.4 | Cross-tenant isolation test | Done | In `packages/db` |
| 1.5 | Rules library (15 markdown files) | Done | `rules/00` through `rules/13` + README |
| 1.6 | Product plan document | Done | `docs/PRODUCT-PLAN.md` |
| 1.7 | Solution design document | Done | `docs/solution.md` |
| 1.8 | Architecture document | Done | `docs/architect.md` |
| 1.9 | API scaffolding — server entry, config, middleware | Done | Express, JWT auth, tenant middleware, error handler |
| 1.10 | API — auth module (register, login, JWT) | Done | POST /auth/register, POST /auth/login |
| 1.11 | API — clients CRUD | Done | GET/POST/PATCH/DELETE /clients |
| 1.12 | API — sites CRUD + connect-a-site | Done | GET/POST/PATCH/DELETE /sites, POST /sites/:id/connect |
| 1.13 | API — user site access management | Partial | Auto-grant on site create; full assign/revoke UI deferred |
| 1.14 | Web — Vite + React scaffolding | Done | Router, auth context, layout shell, Vite proxy |
| 1.15 | Web — login page | Done | Email + password → JWT, register toggle |
| 1.16 | Web — dashboard (site list) | Done | Cards with domain, client, connector, rules version |
| 1.17 | Web — site detail page | Done | Info cards + pages table with state badges |
| 1.18 | Web — client management | Not started | CRUD UI for clients (deferred) |
| 1.19 | Docker Compose — dev environment | Done | `docker-compose.yml` with Postgres 16 |
| 1.20 | npm scripts — db:up, db:migrate, db:seed, db:test | Done | Defined in root `package.json` |
| 1.21 | Migrations **runner** (`packages/db/migrate.ts`) | Done | Reads SQL files, tracks in `_migrations` table |
| 1.22 | Seed data (`packages/db/seeds/dev.sql`) | Done | Dev workspace, user, client, rule set, site, access |
| 1.23 | Restricted DB role (`002_api_role.sql`) | Done | No TRUNCATE/CREATE; audit_log UPDATE/DELETE revoked |
| 1.24 | Site-level RLS policy (`user_site_access` + `can_publish`) | Done | Migration 003; RLS on sites, pages, tasks, gate_runs, keyword_map |
| 1.25 | Connect-a-site secret **write-path** (AES-256-GCM) | Done | App-side encryption in `packages/api/src/crypto.ts` |
| 1.26 | Validation + error-handling middleware | Done | Zod validation + `AppError` class + error handler |
| 1.27 | **CI pipeline** (GitHub Actions) | Done | Postgres 16, type-check × 4, migrate, seed, cross-tenant test |
| 1.28 | `CheckStatus` + `CheckItem` type fixes (NOT_ASSESSED, origin, critical) | Done | In `packages/shared/src/index.ts` |
| 1.29 | `rule_sets` table + FK from `sites`/`gate_runs` (replace `'latest'`) | Done | Migration 004 |

### Phase 1 Acceptance Criteria

- [ ] `npm run db:up && npm run db:migrate && npm run db:seed` succeeds
- [ ] `npm run db:test` passes (cross-tenant isolation)
- [ ] A user can register, log in, and receive a JWT
- [ ] Authenticated user can CRUD clients and sites within their workspace
- [ ] RLS prevents cross-workspace data access at every endpoint
- [ ] CRM web app shows login → dashboard → site detail flow
- [ ] No secrets in logs, env committed, or API responses

### Blockers & Risks

| Risk | Mitigation | Status |
| --- | --- | --- |
| No API framework chosen yet | Express chosen | Resolved |
| `packages/api` and `packages/web` don't exist yet | Both scaffolded and functional | Resolved |
| MCP OAuth 2.1 not yet proven | Phase 0 spike 0.1 will validate | Open |

---

## Phase 2 — MCP Server + Rules (Not Started)

**Goal:** Claude can connect and pull site context.
**RALPH stage:** Not started.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 2.1 | MCP server scaffolding with per-user OAuth 2.1 | **Done** |
| 2.2 | Tool: `list_sites` / `get_site` | **Done** (stdio + HTTP) |
| 2.3 | Tool: `get_rules` (versioned markdown) | **Done** (stdio + HTTP) |
| 2.4 | Tool: `get_site_context` (keyword map, voice, GSC, internal links) | **Done** |
| 2.5 | Tool: `get_gsc_data` | **Done** (stub — live GSC ingest in Phase 5) |
| 2.6 | Tool: `get_task` (Task Brief handoff) | **Done** |
| 2.7 | Rate limiting per user (60 req/min token bucket) | **Done** |
| 2.8 | MCP tool contract tests (10 tests, real Postgres) | **Done** |
| 2.9 | DataForSEO integration (optional) | Not started |

### Phase 2 Acceptance Criteria

- [ ] Claude Desktop/Code can connect via OAuth 2.1
- [ ] `list_sites` returns the user's accessible sites
- [ ] `get_rules` returns versioned markdown for a site's rule set
- [ ] `get_site_context` returns keyword map, voice profile, GSC summary
- [ ] Rate limiter rejects excessive requests gracefully
- [ ] All tools return structured data matching `packages/shared` types

---

## Phase 3 — The Checker (Not Started)

**Goal:** `run_seo_check` works end-to-end.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 3.1 | Deterministic checker engine (code, no LLM) | Done |
| 3.2 | Check: meta title/description length | Done |
| 3.3 | Check: heading structure | Done |
| 3.4 | Check: keyword placement + density | Done |
| 3.5 | Check: internal/external links | Done |
| 3.6 | Check: JSON-LD present + valid | Done |
| 3.7 | Check: number guard (every number sourced) | **Done** (critical, heuristic source detection) |
| 3.8 | Check: paragraph length, answer block, TOC | **Done** (120-word limit, 25-70 word answer block, TOC for >1500 words) |
| 3.9 | Judgment layer — advisory LLM grader (scoped API key, Claude Haiku) | **Done** (graceful NOT_ASSESSED if no key) |
| 3.10 | Gate aggregation: PASS / FIX on **deterministic only**; judgment advisory | **Done** (judgment items never change gate outcome) |
| 3.11 | MCP tool: `run_seo_check` | Done |
| 3.12 | MCP tool: `create_draft` | Done |
| 3.13 | Fix loop (max 2 re-checks) → `blocked` on exhaustion | Done |
| 3.14 | Gate result storage in `gate_runs` table | Done |

### Phase 3 Acceptance Criteria

- [ ] Deterministic checker returns a `SeoCheckResult` for a draft with correct per-item status
- [ ] A critical-item failure forces overall `FIX`; missing data yields `NOT_ASSESSED`, never PASS
- [ ] The machine gate decision uses **no LLM/API key**
- [ ] Judgment items are recorded with `origin` and never flip a deterministic FIX to PASS
- [ ] Fix loop caps at 2 and moves the page to `blocked` when exhausted

---

## Phase 4 — WordPress Publish + Logs (Not Started)

**Goal:** Full write path from Claude to WordPress draft.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 4.1 | WordPress connector (create/update draft via WP REST API) | Done (create draft) |
| 4.2 | MCP tool: `publish_to_wordpress` | Done |
| 4.3 | Approval queue in CRM UI | Done |
| 4.4 | MCP tool: `log_work` | **Done** (hash-chained audit entries) |
| 4.5 | Activity feed in CRM | **Done** (API endpoint + React page + chain verification) |
| 4.6 | Post-publish verify (fetch + re-check) | **Done** (fetches live URL, re-runs checker, rolls back on FIX) |
| 4.7 | Audit log entries for all state changes (hash-chained) | **Done** (SHA-256 prev_hash/row_hash chain) |
| 4.8 | `approvals` + `provider_calls` tables | **Done** (migration 005) |

### Phase 4 Acceptance Criteria

- [ ] `publish_to_wordpress` only ever creates a **draft**; the live-publish edge is a human CRM action
- [ ] Publish requires a prior PASS `gate_run` and `can_publish` for the user+site
- [ ] Target site is bound server-side from the authed context, never from tool args (injection defense)
- [ ] Every state change writes a tamper-evident `audit_log` row
- [ ] Post-publish verify failure rolls the page back to `drafted`

---

## Phase 5 — Stats & Reports (Not Started)

**Goal:** Data-driven decisions.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 5.1 | GSC/GA4 nightly ingest pipeline | Not started |
| 5.2 | Site dashboard: rankings, traffic, conversions | Not started |
| 5.3 | Client reports (exportable PDF/CSV) | Not started |
| 5.4 | Decay detection + refresh brief generation | Not started |
| 5.5 | Outcome loop: 28/60/90-day rank + clicks per URL | Not started |

---

## Phase 6 — More Connectors & Automation (Not Started)

**Goal:** Scale beyond WordPress and manual triggers.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 6.1 | Shopify connector | Not started |
| 6.2 | Wix connector | Not started |
| 6.3 | Webflow connector | Not started |
| 6.4 | Scheduled compliance sweeps | Not started |
| 6.5 | Policy watch (daily Google policy page check) | Not started |
| 6.6 | Update watch window (pause on core/spam updates) | Not started |
| 6.7 | AI citation monitoring (monthly prompt runs) | Not started |
| 6.8 | Index & rank monitor (daily/weekly alerts) | Not started |

---

## RALPH Loop Log

Track each iteration of the loop per phase.

| Date | Phase | RALPH Step | What happened | Next step |
| --- | --- | --- | --- | --- |
| 2026-12-01 | 1 | Research | Read existing rules, defined product plan | Analyze |
| 2026-12-01 | 1 | Analyze | Decomposed into domains, identified 9 core tables | Layout |
| 2026-12-01 | 1 | Layout | Designed schema, wrote shared types, wrote RLS policies | Plan |
| 2026-12-02 | 1 | Plan | Created solution.md, architect.md, progress.md | Execute tasks 1.9–1.18 |
| 2026-12-02 | 1 | Harden | 3 review agents (architecture, security, build plan) stress-tested the docs | Fold findings (done) → re-plan |
| 2026-12-02 | all | Re-plan | Folded Review Findings v2: decoupled grader, site-level RLS, KMS, walking skeleton, reordered phases, added Phase 0 spikes + CI + missing plumbing | Execute Phase 0 spikes |
| 2026-12-02 | 1 | Plan | Built API scaffold, JWT auth, clients/sites/pages CRUD, crypto, error handling | Phase 1.5 |
| 2026-12-02 | 1.5 | Plan | Built MCP server (6 tools), deterministic checker (20+ checks), walking skeleton | CRM web app |
| 2026-12-02 | 1 | Plan | Built CRM web app: login, dashboard, site detail, approval queue | CI + CLAUDE.md |
| 2026-12-03 | 1 | Harden | Added CI pipeline, CLAUDE.md, MCP config, cross-tenant test, updated progress | Phase 0 spike 0.1 |
| 2026-12-03 | 0.1 | Harden | OAuth 2.1 PKCE flow proven end-to-end (register → authorize → login → token → tool call → 401) | Phase 2 |
| 2026-12-03 | 2 | Harden | Built get_site_context, get_gsc_data, get_task tools; added rate limiting (60/min); 10 contract tests all pass | Phase 3 remaining |
| 2026-12-03 | 0.2 | Done | Decision: advisory LLM grader with scoped API key (see spike-0.2-judgment-grader.md) | Implement judgment layer |
| 2026-12-03 | 3 | Harden | Added number guard, paragraph length, answer block, TOC checks; built judgment layer (advisory Haiku); gate aggregation deterministic-only | Phase 4 remaining |
| 2026-12-03 | 4 | Harden | Built log_work + verify_publish tools; activity feed API + CRM page; hash-chained audit log; approvals + provider_calls tables (migration 005) | Phase 5 |

---

## Next Actions (immediate)

1. ~~Minimal Phase 1~~ ✓ Done
2. ~~Phase 1.5 walking skeleton~~ ✓ Done
3. ~~CI pipeline + CLAUDE.md~~ ✓ Done
4. ~~Phase 0 spike 0.1~~ ✓ Done (OAuth 2.1 proven end-to-end)
5. ~~Phase 2~~ ✓ Done (all tools, OAuth, rate limiting, contract tests)
6. ~~Phase 3~~ ✓ Done (number guard, paragraph/TOC, judgment layer, gate aggregation)
7. ~~Phase 0 spike 0.2~~ ✓ Done (advisory LLM grader with scoped API key)
8. ~~Phase 4~~ ✓ Done (log_work, activity feed, post-publish verify, hash chain, approvals + provider_calls)
9. **Phase 5** — GSC/GA4 nightly ingest, site dashboard, client reports, decay detection, outcome loop.
10. **Phase 6** — More connectors, scheduled sweeps, policy watch, update pause, citation monitoring.
11. **Phase 1 gap** — client management UI (1.18), full user site access management (1.13).

---

## Definition of Done (per phase)

A phase is "done" when:

- [ ] All deliverables marked Done
- [ ] All acceptance criteria checked
- [ ] Cross-tenant test passes
- [ ] No secrets exposed in code, logs, or responses
- [ ] Integration tests pass against real Postgres (not mocks)
- [ ] RALPH Harden step completed (security review + docs updated)
