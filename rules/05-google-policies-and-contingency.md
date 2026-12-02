---
id: google-policies-and-contingency
version: 2026.12.01
run_by: policy agent (daily) + scheduled compliance sweeps (cron)
note: keeps published content inside Google policy over time, not just at publish
---

# Google policies & the contingency plan

Two jobs: enforce policy at publish (the gate), and **keep published articles inside
policy as the rules change** via scheduled sweeps.

## Policy guardrails (checked at the gate and on every sweep)

- **Scaled content abuse** — no mass-produced, low-value pages; cadence caps enforced.
- **Helpful content** — written for people, satisfies intent, shows effort/originality.
- **Spam policies** — no cloaking, hidden text, keyword stuffing, sneaky redirects, link schemes.
- **E-E-A-T / YMYL** — real authors, credentials, sources; credentialed review for YMYL.
- **No evasion** — never turn a detection system into an evasion technique.

## Scheduled jobs (cron / scheduler)

| Job | Cadence | What it does |
| --- | --- | --- |
| **Policy watch** | Daily | Read Google policy pages, Search Central changelog, Search Status dashboard. Diff + hash. On change: plain-words summary, exact quote, affected rules, severity, proposed rule diff → **person approves**. |
| **Compliance sweep** | Weekly (+ on new rule version) | Re-run the gate + policy guardrails against **every published article** on the current rule set. Flag any that now **FIX** or breach a policy. Open a remediation task. |
| **Update watch window** | On a Google core/spam update | Auto: pause merges, prunes and mass refreshes; keep normal publishing. Run a before/after report. No rule change without approval. |
| **Index & rank monitor** | Daily/weekly | Watch index status and rankings; alert on drops or deindexing. |
| **Decay detection** | Weekly | Spot traffic/position decay → raise a refresh brief. |
| **AI citation runs** | Monthly | Run the fixed prompt set per engine; track cited/mentioned. |
| **GSC/GA4 ingest** | Nightly | Pull fresh search + analytics data per site. |

## Allowed without approval
- Pause scheduling for affected page types on an urgent change.
- Open an update watch window.

## Never without approval
- Loosening or rewriting any rule.
- Any change that can't be backed by an exact quote from Google.
- Acting on third-party SEO blogs (Google's own pages only).

## Severity → action
- `info` → log. `review` → task for a strategist. `urgent` → pause affected types + alert, remediate flagged articles.
