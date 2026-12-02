---
id: data-model-and-states
version: 2026.12.01
run_by: CRM (schema)
part: engine
note: every tenant table carries workspace_id with row-level security + a cross-tenant test
---

# Data model & states

## Core tables

| Table | Key fields |
| --- | --- |
| `sites` | domain, connector_kind, secret (encrypted), preset, ymyl, rule_set_version, voice_profile_id, cadence_cap, autonomy_state |
| `user_site_access` | user_id, site_id, role, can_publish — drives row-level security |
| `diagnoses` | site_id, ladder_results, bottleneck, leak_lens_findings[], created_at |
| `findings` | site_id, module, area, impact, effort, status, evidence, fix_artifact, recheck_at |
| `keyword_map` | site_id, keyword (unique/site), cluster_id, owner_url, page_type, intent, priority (v,w,c,e), status |
| `serp_snapshots` | cluster_id, results[] (url, type, DR, domain_age, ref_domains, words, formats), features, gap_mode (full/approximate) |
| `briefs` | cluster_id, fanout_questions[], entities[], verified_sources[] (url, supports, fetched_at), first_party_needed[] |
| `tasks` | site_id, type, keyword, profile, rules_version, acceptance_criteria, assignee, draft_id, state |
| `intake_requests` | task_id, kind (fact/asset/choice/author), question, options[], answer, answered_by |
| `pages` | site_id, brief_id, type, mode, tier, state, body, scheduled_at, published_url, remote_id, author_id, reviewer_id |
| `gate_runs` | page_id, rule_set_version, layer_results, audit_result_line, not_verifiable[], outcome |
| `approvals` | object_type (page/batch/merge/robots/rule_set), object_id, approver, decision, note |
| `prompts` / `prompt_runs` | site_id, text, type, engine, run_no, cited, mentioned, cited_url, competitors[], accurate |
| `backlinks` | site_id, target_url, ref_domain, source_url, anchor, first_seen, lost_at |
| `search_metrics` / `conversions` | see `09-measurement-and-revenue.md` |
| `rule_sets` | version, approved_by, diff, status (draft/canary/active/retired) |
| `provider_calls` | site_id, provider, cost, cached, created_at — cost governor |
| `audit_log` | append-only: actor, action, object, rule_version, at — excluded from RLS deletes |

## Page states

`planned` → `awaiting_input` → `researched` → `drafted` → `gate_fix` (max 2 loops) → `awaiting_approval` → `scheduled` → `published` → `monitoring` → `refresh` / `merged` / `retired`.

- A new **rule-set version** sends scheduled pages back through the gate.
- A new **intake answer** re-opens affected pages.
- A failed verify on publish → back to `drafted` (rollback).

## Isolation (from review)
- Postgres **RLS** keyed on `workspace_id` + `user_site_access`; MCP sets `SET LOCAL app.user_id` per request.
- A **cross-tenant test** must pass in CI.
- Secrets (WP passwords, Google tokens, provider + grader keys) in a secrets manager, encrypted, never logged.
