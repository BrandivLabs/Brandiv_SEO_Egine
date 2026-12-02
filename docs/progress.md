# Brandiv SEO Engine — Progress Tracker

> RALPH Loop: Research → Analyze → Layout → Plan → Harden
> Updated: 2026-12-02

---

## Overall Status

| Phase | Name | RALPH Stage | Status |
| --- | --- | --- | --- |
| 0 | **Spikes (week 1): MCP OAuth + grader path** | — | **Not started (do first)** |
| 1 | CRM core + sites (minimal auth + 1 site) | Layout → Plan | **In progress** |
| 1.5 | **Walking skeleton (end-to-end slice)** | — | Not started |
| 2 | MCP server + rules (full) | — | Not started |
| 3 | The checker | — | Not started |
| 4 | WordPress publish + logs | — | Not started |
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
| 0.1 | Hosted MCP server with OAuth 2.1 custom connector, connected to Claude Desktop/web, one trivial tool returning data | Not started | Claude calls the tool and gets a response through the real OAuth handshake |
| 0.2 | Judgment-grader execution path decision | Not started | A written decision: scoped grader API key (advisory) vs. human sign-off — with the invocation mechanism proven in a throwaway |

---

## Phase 1.5 — Walking Skeleton (end-to-end slice)

**Goal:** prove the full path on a single seeded site before generalizing.

| # | Deliverable | Status |
| --- | --- | --- |
| 1.5.1 | One seeded site + user + `user_site_access` row in Postgres | Not started |
| 1.5.2 | MCP tools: `get_rules`, `create_draft`, `run_seo_check` (deterministic only), `publish_to_wordpress` (WP draft) | Not started |
| 1.5.3 | Claude connects → pulls rules → drafts → checks → writes a WP draft | Not started |
| 1.5.4 | Human approval stub (approval list, not full UI) | Not started |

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
| 1.9 | API scaffolding — server entry, config, middleware | Not started | Express or Fastify; JWT auth, tenant middleware |
| 1.10 | API — auth module (register, login, JWT) | Not started | POST /auth/register, POST /auth/login |
| 1.11 | API — clients CRUD | Not started | GET/POST/PATCH/DELETE /clients |
| 1.12 | API — sites CRUD + connect-a-site | Not started | GET/POST/PATCH/DELETE /sites, POST /sites/:id/connect |
| 1.13 | API — user site access management | Not started | Assign/revoke user access to sites |
| 1.14 | Web — Vite + React scaffolding | Not started | Router, auth context, layout shell |
| 1.15 | Web — login page | Not started | Email + password → JWT |
| 1.16 | Web — dashboard (site list) | Not started | Cards with site domain, status, connector type |
| 1.17 | Web — site detail page | Not started | Config, connected users, rule set version |
| 1.18 | Web — client management | Not started | CRUD UI for clients |
| 1.19 | Docker Compose — dev environment | Done | `docker-compose.yml` with Postgres 16 |
| 1.20 | npm scripts — db:up, db:migrate, db:seed, db:test | Done | Defined in root `package.json` |
| 1.21 | Migrations **runner** (`packages/db/migrate.ts`) | Not started | Scripts exist in 1.20 but the runner itself is unbuilt |
| 1.22 | Seed data (`packages/db/seeds/dev.sql`) | Not started | Dev workspace, user, sample site |
| 1.23 | Restricted DB role (`002_api_role.sql`) — not SUPERUSER/BYPASSRLS | Not started | Security C2; API must not connect as owner |
| 1.24 | Site-level RLS policy (`user_site_access` + `can_publish`) | Not started | Security C1 — the credential-leak fix |
| 1.25 | Connect-a-site secret **write-path** (envelope encryption) + test | Not started | 1.12 assumes it; no key-mgmt/write deliverable existed |
| 1.26 | Validation + error-handling middleware | Not started | Boundary input validation; typed error responses |
| 1.27 | **CI pipeline** (runs migrate + db:test + unit/integration) | Not started | The Definition of Done depends on CI; it was a deliverable nowhere |
| 1.28 | `CheckStatus` + `CheckItem` type fixes (NOT_ASSESSED, origin, critical) | Not started | Review R6 — before the checker is built |
| 1.29 | `rule_sets` table + FK from `sites`/`gate_runs` (replace `'latest'`) | Not started | Review R5 — reproducibility lock-in |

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
| No API framework chosen yet | Start with Express (simpler); migrate to Fastify if perf needed | Open |
| `packages/api` and `packages/web` don't exist yet | Scaffold in next work session | Open |

---

## Phase 2 — MCP Server + Rules (Not Started)

**Goal:** Claude can connect and pull site context.
**RALPH stage:** Not started.

### Planned Deliverables

| # | Deliverable | Status |
| --- | --- | --- |
| 2.1 | MCP server scaffolding with per-user OAuth 2.1 | Not started |
| 2.2 | Tool: `list_sites` / `get_site` | Not started |
| 2.3 | Tool: `get_rules` (versioned markdown) | Not started |
| 2.4 | Tool: `get_site_context` (keyword map, voice, GSC, internal links) | Not started |
| 2.5 | Tool: `get_gsc_data` | Not started |
| 2.6 | Tool: `get_task` (Task Brief handoff) | Not started |
| 2.7 | Rate limiting per user | Not started |
| 2.8 | MCP tool contract tests | Not started |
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
| 3.1 | Deterministic checker engine (code, no LLM) | Not started |
| 3.2 | Check: meta title/description length | Not started |
| 3.3 | Check: heading structure | Not started |
| 3.4 | Check: keyword placement + density | Not started |
| 3.5 | Check: internal/external links | Not started |
| 3.6 | Check: JSON-LD present + valid | Not started |
| 3.7 | Check: number guard (every number sourced) | Not started |
| 3.8 | Check: paragraph length, answer block, TOC | Not started |
| 3.9 | Judgment layer — **decoupled** (advisory grader key OR human sign-off per Phase 0.2) | Not started |
| 3.10 | Gate aggregation: PASS / FIX on **deterministic + number guard only**; judgment advisory | Not started |
| 3.11 | MCP tool: `run_seo_check` | Not started |
| 3.12 | MCP tool: `create_draft` | Not started |
| 3.13 | Fix loop (max 2 re-checks) → `blocked` on exhaustion | Not started |
| 3.14 | Gate result storage in `gate_runs` table | Not started |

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
| 4.1 | WordPress connector (create/update draft via WP REST API) | Not started |
| 4.2 | MCP tool: `publish_to_wordpress` | Not started |
| 4.3 | Approval queue in CRM UI | Not started |
| 4.4 | MCP tool: `log_work` | Not started |
| 4.5 | Activity feed in CRM | Not started |
| 4.6 | Post-publish verify (Playwright fetch + re-check) | Not started |
| 4.7 | Audit log entries for all state changes (hash-chained) | Not started |
| 4.8 | `approvals` + `provider_calls` tables | Not started |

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

---

## Next Actions (immediate) — reordered after the v2 review

1. **Phase 0 spike 0.1** — stand up a hosted MCP server with OAuth 2.1 and connect it to Claude Desktop/web with one trivial tool.
2. **Phase 0 spike 0.2** — decide and prove the judgment-grader execution path (scoped advisory key vs. human sign-off).
3. **Minimal Phase 1** — `packages/api` scaffold, JWT auth + tenant middleware, migrations runner (1.21), seed (1.22), restricted DB role (1.23), site-level RLS (1.24), secret write-path (1.25), CI (1.27).
4. **Phase 1.5 walking skeleton** — MCP `get_rules` + `create_draft` + `run_seo_check` (deterministic) + `publish_to_wordpress`; one seeded site, end to end.
5. **Then** generalize the CRM UI (dashboard, site detail) and the remaining CRUD. Defer client-management UI (1.18).

---

## Definition of Done (per phase)

A phase is "done" when:

- [ ] All deliverables marked Done
- [ ] All acceptance criteria checked
- [ ] Cross-tenant test passes
- [ ] No secrets exposed in code, logs, or responses
- [ ] Integration tests pass against real Postgres (not mocks)
- [ ] RALPH Harden step completed (security review + docs updated)
