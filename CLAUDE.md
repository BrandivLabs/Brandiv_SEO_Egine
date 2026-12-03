# Brandiv SEO Engine — Project Instructions

## What this is

A CRM + hosted MCP server that connects the team's Claude to WordPress,
Google data, and a versioned SEO rules library. It has a two-layer quality
checker (deterministic code gate + advisory judgment) and draft-first publishing.

## Repo structure

```
rules/                 SEO rules library (15 versioned markdown files) — source of truth
docs/                  solution.md, architect.md, progress.md, PRODUCT-PLAN.md
packages/
  shared/              TypeScript types (mirrors the data model)
  db/                  Postgres schema, migrations, RLS, cross-tenant test
  api/                 Node/TypeScript REST API (Express, JWT auth)
  mcp/                 MCP server (stdio, 6 tools)
  web/                 Vite + React CRM front end
```

## Local development

```bash
cp .env.example .env        # fill in secrets
npm install
npm run db:up               # start Postgres via docker
npm run db:migrate          # run migrations (001-004)
npm run db:seed             # seed dev data
npm run api:dev             # API on :3001
npm run web:dev             # Vite on :5173 (proxies /api to :3001)
npm run mcp:dev             # MCP server on stdio
```

## Key design decisions

- **Tenant isolation lives in the DB.** Postgres RLS on `workspace_id` +
  site-level RLS on `user_site_access`. The API sets `SET LOCAL app.workspace_id`
  and `SET LOCAL app.user_id` per transaction via `withTenant()`.
- **One tenant-context enforcement point.** Both the API and MCP server use
  `withTenant()` — never bypass it with raw queries outside a transaction.
- **Deterministic gate is the machine decision.** `run_seo_check` gates on code
  checks only (no LLM). The judgment layer is advisory and recorded separately.
- **Draft-first.** `publish_to_wordpress` creates a WordPress **draft**, never
  live. A human reviews and publishes in the CRM.
- **Secrets encrypted app-side.** AES-256-GCM in Node, never through SQL. The
  encryption key comes from env, not the DB.
- **No ORM.** Raw SQL with `pg`. Parameterized queries only.

## Rules for working in this codebase

- Never log secrets, passwords, tokens, or full article bodies.
- Never bypass RLS — all DB queries go through `withTenant()`.
- Never create a WordPress post with `status: "publish"`.
- The `audit_log` table is append-only: no UPDATE or DELETE.
- `CheckItem` must always include `origin` (deterministic/judgment/writer-self)
  and `critical` flag.
- `rule_set_version` must reference a `rule_sets` row, not the literal `'latest'`.
- Integration tests hit real Postgres, not mocks.

## MCP tools

| Tool | Type | What it does |
| --- | --- | --- |
| `list_sites` | read | Sites the user can access |
| `get_site` | read | Detailed site info |
| `get_rules` | read | Full SEO rule library as markdown |
| `get_site_context` | read | Keyword map, existing pages, active tasks, voice profile |
| `get_gsc_data` | read | GSC performance data (stub — live ingest in Phase 5) |
| `get_task` | read | Task brief with keyword context, draft state, gate history |
| `create_draft` | write (CRM) | Save an article draft |
| `run_seo_check` | check | Deterministic quality gate → PASS/FIX/CONDITIONAL |
| `publish_to_wordpress` | write (external) | Create a WP **draft** (requires prior PASS + can_publish) |
| `log_work` | write (audit) | Log a work activity with hash-chained audit trail |
| `verify_publish` | check | Post-publish verify: re-check live page, roll back if failed |

## Testing

```bash
npm run db:test             # cross-tenant isolation test
npm run build               # type-check all packages
```

## Plan docs

- `docs/solution.md` — RALPH loop solution design with Review Findings v2
- `docs/architect.md` — system architecture with inline review corrections
- `docs/progress.md` — phase tracker with deliverables and acceptance criteria
