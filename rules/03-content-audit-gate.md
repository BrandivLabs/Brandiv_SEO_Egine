---
id: content-audit-gate
version: 2026.12.01
run_by: Claude grading step + CRM code
result: PASS | FIX | CONDITIONAL
note: the 13-item gate that nothing ships past
---

# Content Audit Gate (13 items, 5 layers)

Runs on every drafted article. Layers 1–2 are deterministic (code); 3–5 are
model-assisted (a Claude grading step, separate from the writer). Not-verifiable is
listed, never counted as pass.

## Layer 1 — Access & indexing (code)
1. Page is indexable (no stray noindex), canonical correct.
2. Main content, price/phone and internal links are in the raw HTML (not JS-only).

## Layer 2 — On-page truth (code)
3. JSON-LD present, valid, consistent with the visible page.
4. Every number maps to a confirmed source (number guard).
5. On-page checks pass (see `01-on-page-deterministic.md`).

## Layer 3 — Effort (judge)
6. Passes the 9-signal effort check (pass/fail).
7. ≥2 information-gain elements on a money page.
8. Tier labelled honestly (Synthesis vs First-party).

## Layer 4 — Leak Lens alignment (judge)
9. No cannibalisation; correct owner URL (map check).
10. Topical fit with the site; no demotion exposure introduced.
11. Entities/authors real and consistent.

## Layer 5 — Citation & conversion (judge)
12. Answer block + query-shaped headings + sourced facts (AI citation layer).
13. Trust stack real; CTA placed per intent; YMYL reviewed by a credentialed person.

## Result line
- Any critical item (1, 3, 4, 6, 13-YMYL) fails → **FIX**.
- Non-critical fails or missing data → **CONDITIONAL (lists what wasn't verifiable)**.
- All pass → **PASS**.
