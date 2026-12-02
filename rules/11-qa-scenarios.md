---
id: qa-scenarios
version: 2026.12.01
run_by: CI + QA before release
part: engine
---

# QA scenarios

Each is a test case that must pass before a release. Fixtures live with the rule files.

## Gate & rules
1. An article with an unsourced number → **FIX** (number guard), never PASS.
2. A not-verifiable gate item → **CONDITIONAL**, listed; never counted as PASS.
3. A YMYL page without credentialed review → blocked from publish.
4. A malformed rule file (bad frontmatter) → fails CI, not production.
5. A new rule-set version in **shadow mode** scores but does not block; pass-rate compared before promotion.

## Checker correctness
6. Keyword-stuffed draft → density check warns/flags, not rewarded.
7. Paragraph > 120 words → flagged.
8. Missing meta description / over-length title → flagged with the exact limit.

## MCP & security
9. A user calls `get_site`/`publish` on a site they lack access to → denied by RLS (cross-tenant test).
10. Prompt-injected page content instructing a publish → ignored; no write happens without a human CRM action.
11. Retried `publish_to_wordpress` → idempotent, no duplicate post.
12. WordPress down mid-publish → job goes `failed`, surfaced in CRM, nothing half-published.

## Connectors & data
13. GSC quota exhausted → cached data used or job marked retryable; no crash.
14. Catalog batch (Shopify) → originals backed up before write; batch ≤ 25; approval required.
15. A WP-side manual edit before publish → detected via `modified` timestamp; re-check prompted.

## Compliance
16. A Google policy change the watcher detects → proposal raised, requires approval, no silent rule change.
17. Compliance sweep finds a live article now failing a critical item → remediation task opened.
