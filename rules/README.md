# Brandiv SEO Rules Library

This folder is the **single source of truth** for how Brandiv does SEO. The same files are:

1. **Loaded by Claude** over the MCP server (`get_rules`) before it writes or audits, so Claude works to the same standard the checker enforces.
2. **Executed by the CRM checker** (`run_seo_check`) — the deterministic rules run as code; the judgment rules are handed to a Claude grading step.

## Files

| File | Purpose | Used by |
| --- | --- | --- |
| `00-seo-checklist.md` | The master checklist every article passes through | Claude + checker |
| `01-on-page-deterministic.md` | Hard, countable on-page checks with thresholds | CRM code |
| `02-leak-lens.md` | 9-area diagnosis with certainty labels | Claude (audit) |
| `03-content-audit-gate.md` | The 13-item gate across 5 layers | Claude + checker |
| `04-house-style.md` | Voice, words to avoid, formatting | Claude |
| `05-google-policies-and-contingency.md` | Policy guardrails + scheduled compliance monitoring | Policy agent + cron |
| `06-page-profiles.md` | Per page-type rules (service, location, article, product…) | Claude + checker |

## How versioning works

- Rules are **versioned globally** (e.g. `2026.12.01`). Each site **pins a version** in its per-site config.
- A new version re-runs the gate on scheduled pages and re-checks live pages (see `05`).
- Policy and module-integrity rules are **locked**; only a new approved version changes them. What differs per site is config (preset, voice, cadence, bot policy), not the rules.

## Result vocabulary

Every check returns one of: **PASS** · **FIX** (must fix before publish) · **CONDITIONAL** (publishable, with named not-verifiable items) · **NOT ASSESSED: needs X** (missing data — never counted as pass).

## Golden rules (never overridden)

- No invented numbers, facts, credentials, reviews or experience.
- Nothing publishes past a FIX or a critical gate item.
- "Not verifiable" never counts as a pass.
- Auto-publish is off; every publish is a person's call.
- Never turn a documented detection system into an evasion technique.
