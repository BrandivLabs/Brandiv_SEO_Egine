# Brandiv SEO Engine — Product Plan

> Canonical, living version: the shared plan doc in the project. This file is a
> snapshot committed to the repo. The detailed, authoritative spec lives in
> [`/rules`](../rules/).

## Goal & scope

Brandiv SEO Engine is a CRM that doubles as the control centre for your team's
SEO work in Claude. Your team already uses Claude to write articles and audit
sites; this system links your client sites, holds your SEO rules, and connects
to Claude through an MCP server so a team member can say "work on site X" and
Claude has everything it needs. When an article is written, the CRM checks it
against your rules and logs the work. The CRM is the bridge and the single
source of truth.

Three pieces: a **CRM** (sites, projects, rules, logs, stats), an **MCP server**
(connects Claude to the CRM, WordPress and Google data), and a **rules + checker**
(your SEO checklist as markdown, plus a validator that returns PASS / FIX /
CONDITIONAL).

**v1 is "done" when** a team member in Claude can pick a linked site, pull its
rules and context over MCP, write an article, run the SEO check, publish to
WordPress (as a draft), and have the work and result logged in the CRM.

## How it works

1. **Link the site** in the CRM (WordPress or custom) and attach its rule set and config.
2. **Team member opens Claude** (Desktop or Code) with the Brandiv MCP server connected, and says "work on site X — write an article on topic Y."
3. **Claude pulls context over MCP** — the site's rules (markdown), checklist, keyword target, brand voice, GSC data.
4. **Claude drafts or audits** against those rules.
5. **Claude calls `run_seo_check`** — the CRM runs the article against the rules and returns findings + a result line (PASS / FIX / CONDITIONAL).
6. **Fix loop** — Claude addresses FIX items and re-checks.
7. **Publish** — Claude calls `publish_to_wordpress` — the article lands as a **draft** in the CRM and in WordPress, and a person reviews and publishes.
8. **Log & stats** — the CRM records who did what, the check result, and updates the site's stats.

## Architecture

| Piece | What it is | Build notes |
| --- | --- | --- |
| **CRM web app** | Sites, projects, rules library, checks, work logs, stats | Vite + React UI on a Node/TypeScript API |
| **MCP server** | The bridge — exposes CRM + WordPress + Google data to Claude as tools | Same TypeScript codebase; hosted (remote) with per-user auth |
| **Rules library** | Your SEO checklist / engine as versioned markdown | One source of truth for Claude and the checker |
| **Checker** | Validates an article against the rules | Deterministic code checks + Claude for judgment calls |
| **Connectors** | WordPress publish, GSC/GA4, GTM, SERP/backlink (optional) | DNS is never written |
| **Database** | Postgres, row-level security per workspace | Logs, stats, rule versions, check results |

## The MCP server

The tools Claude calls. Each returns structured data; writes that change a site
need approval per the automation rules. State-changing tools only **propose** — a
human action in the CRM executes, tied to a draft + site + user token. Fetched
page content is data, never a trigger.

| Tool | Does |
| --- | --- |
| `list_sites` / `get_site` | Sites a user can work on, with status and config |
| `get_rules` | The site's rule set + checklist as markdown (versioned) |
| `get_site_context` | Keyword map, brand voice, recent GSC data, internal-link targets |
| `get_gsc_data` | Clicks, impressions, position, top queries for a URL |
| `create_draft` | Save an article draft into the CRM |
| `run_seo_check` | Run the article against the rules → findings + PASS/FIX/CONDITIONAL |
| `publish_to_wordpress` | Create or update a WordPress **draft** (title, body, meta, schema); a person publishes |
| `log_work` | Record what the team member / Claude did on the project |
| `get_project` / `update_project` | Project state, assignee, checklist progress |
| `get_task` | Task Brief handoff: site, keyword, profile, rules version, acceptance criteria, draft slot |

## The SEO rules & the checker

**Rules as markdown.** Your checklist and the Brandiv SEO System live as
versioned markdown in [`/rules`](../rules/). Claude loads them over MCP
(`get_rules`) so it writes to the same standard the checker enforces.

**The checker runs in two layers:**

- **Deterministic (CRM code)** — meta title/description length, heading structure, schema present and valid, internal links in/out, keyword placement, image alt text, "every number maps to a source." Fast, free, identical every time. No LLM, no API key.
- **Judgment (Claude)** — content effort, intent match to the SERP, E-E-A-T, the gate items that need reading. Run with the rules loaded, as a separate call from the writer so it isn't grading itself.

**Result:** PASS / FIX / CONDITIONAL with findings (area → evidence → finding →
action → priority) and a not-verifiable list. Nothing publishes past a FIX or a
critical gate item.

## Ongoing compliance (the contingency plan)

Scheduled jobs keep published articles inside Google policy as the rules change.
See [`rules/05-google-policies-and-contingency.md`](../rules/05-google-policies-and-contingency.md).

| Job | Cadence | What it does |
| --- | --- | --- |
| Policy watch | Daily | Reads Google's policy pages + changelog; proposes rule changes you approve |
| Compliance sweep | Weekly + on new rule version | Re-runs the gate over published articles; flags drift, opens remediation tasks |
| Update watch window | On a Google core/spam update | Pauses merges / prunes / mass refreshes; before-and-after report |
| Index & rank monitor | Daily/weekly | Alerts on drops or deindexing |
| Decay detection | Weekly | Raises refresh briefs when traffic/position slips |
| AI citation runs | Monthly | Runs the fixed prompt set per engine |
| GSC/GA4 ingest | Nightly | Fresh search + analytics data |

## Build plan

1. **Phase 1 · CRM core + sites** — Auth/roles, clients, sites, connect-a-site, Postgres with per-workspace security. *(In progress — this push.)*
2. **Phase 2 · MCP server + rules** — Hosted MCP server with per-user auth, the rules library, `list_sites` / `get_rules` / `get_site_context`.
3. **Phase 3 · The checker** — Deterministic checks as code, then judgment via Claude; `run_seo_check` + `create_draft`.
4. **Phase 4 · WordPress publish + logs** — `publish_to_wordpress`, approval flow, `log_work`, activity feed.
5. **Phase 5 · Stats & reports** — GSC/GA4 dashboards, rankings, client reports.
6. **Phase 6 · More connectors & automation** — SERP/backlink providers, more site platforms, scheduled re-checks, rank monitoring.

## Decisions so far

| Decision | Choice |
| --- | --- |
| Architecture | CRM + hosted MCP server + rules/checker; Claude is the writer |
| Reference | Veya MCP (WordPress plugin) — borrow auth, server-side scorers, knowledge-over-MCP, trust model |
| Stack | Node/TypeScript API + Postgres; Vite + React CRM UI; MCP server in the same codebase |
| Repo | BrandivLabs/Brandiv_SEO_Egine |
| Google accounts | Agency account for GSC / GA4 / GTM |
| AI | The team's Claude via MCP (not the API); deterministic checks in code |
| Grader | Deterministic checks in code (no API); Claude does writing + judgment in chat |
| Data providers | GSC from the start; Playwright to fetch/render pages + post-publish verify; Claude web search for SERP research (approximate). Never scrape Google SERPs. DataForSEO added at Phase 2. |
| Claude surface | Claude web + Desktop only — OAuth 2.1 custom connector |
| Publish path | Draft in CRM + WordPress draft first; a person reviews and publishes |
| Sites at launch | Up to 5 |

## Review findings (highlights)

Three review agents stress-tested the plan. The highest-value items:

- **The checker's judgment layer needs a path to run.** Recommend a scoped grader API key later, or make judgment items advisory + mandatory human sign-off, with PASS/FIX gated on deterministic + number-guard.
- **Prompt-injection / confused-deputy on MCP writes.** State-changing tools only *propose*; a human action executes. Fetched content is data, never a trigger.
- **Tenant isolation lives in the data layer.** Postgres RLS on `workspace_id` + a `user_site_access` join, `SET LOCAL app.user_id` per request, and a cross-tenant test that must pass in CI. *(Implemented in Phase 1.)*
- **Credentials.** WordPress app passwords and Google OAuth tokens encrypted at rest, least scope, rotated.
- **Content score is a floor, not a target.** Add an outcome loop: 28/60/90-day rank + clicks + conversions per URL; links/authority and demand are the real levers.
- **A Task Brief handoff object** so the Claude flow doesn't drift: one Task Brief ID; Claude's first call is `get_task(id)`. The CRM draft is the only source of truth; chat is a scratchpad.

## Still open

- **Connector priority** — of the 5 sites, WordPress vs other split? (Default: WordPress first.)
