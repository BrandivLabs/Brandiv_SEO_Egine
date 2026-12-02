# Brandiv SEO Engine

A CRM that doubles as the control centre for the team's SEO work in Claude. It
links client sites, holds the SEO rules, and connects to Claude through an MCP
server so a team member can say "work on site X" and Claude has everything it
needs. When an article is written, the CRM checks it against the rules and logs
the work. The CRM is the bridge and the single source of truth.

- **The plan:** [`docs/PRODUCT-PLAN.md`](docs/PRODUCT-PLAN.md)
- **The SEO rules & checklist (the spec):** [`rules/`](rules/)

## Three pieces

| Piece | What it is |
| --- | --- |
| **CRM** | Sites, projects, rules, logs, stats (Vite + React on a Node/TS API) |
| **MCP server** | Hosted bridge exposing CRM + WordPress + Google data to Claude as tools |
| **Rules + checker** | The SEO checklist as versioned markdown + a validator (PASS / FIX / CONDITIONAL) |

## Repo layout

```
rules/                 The SEO rules library (15 versioned markdown files) — source of truth
docs/PRODUCT-PLAN.md   The product plan (snapshot of the living plan doc)
packages/
  shared/              Shared TypeScript types (mirrors the data model)
  db/                  Postgres schema, migrations, row-level security, cross-tenant test
  api/                 Node/TypeScript API (auth, roles, clients, sites, projects, tasks)  [Phase 1]
  mcp/                 Hosted MCP server (get_rules, run_seo_check, publish-as-draft)       [Phase 2]
  web/                 Vite + React CRM front end                                           [Phase 1]
docker-compose.yml     Local Postgres for development
```

## Status

Phase 1 is in progress. Pushed so far: the full rules library, the product plan,
the monorepo setup, shared types, and the database schema with per-workspace
row-level security and a cross-tenant isolation test.

## Local development

```bash
cp .env.example .env        # fill in secrets
npm install
npm run db:up               # start Postgres (docker)
npm run db:migrate
npm run db:seed
npm run db:test             # cross-tenant isolation test
```

## Principles (enforced, not optional)

- **Draft-first.** Nothing publishes live automatically; a person reviews and publishes.
- **Deterministic checks in code, judgment in Claude.** No LLM/API key needed for the on-page gate.
- **Tenant isolation in the data layer.** Postgres RLS on `workspace_id`; a cross-tenant test must pass in CI.
- **Secrets encrypted at rest, never logged.** WordPress app passwords and Google tokens.
- **Never scrape Google SERPs.** GSC for owned-site data; Playwright for page fetch/render.
