---
id: house-style
version: 2026.12.01
run_by: Claude (writer) + rules engine (code checks)
source: SEO System Guide — "How the writing works"
note: a site's voice_profile overrides tone; truth rules are global and locked
---

# House style & truth rules

## Truth rules (never switched off)
- Never invent statistics, customers, quotes, results, ratings or stories. Use a placeholder `[STORY: what it should show]`; the gate FAILS if one is left in.
- Every statistic has a working source link, opened during research, listed again under Sources.
- Claim only features that are built. Planned ones say "coming soon" or are left out.
- Prices only via shortcodes filled from the site's own pricing at render time — never a typed price.
- Never name a data supplier or AI vendor; never link to a competitor domain (names in text only).
- Never recommend scraping Google.

## Voice
- First person, a real named author with a linked bio.
- Plain words, short sentences, ~8th-grade reading level.
- Answer first. A story or worked example in the first 150 words, and 2+ more through the post.
- No em dashes (hard fail).

## Banned words (gate fails on any; default list — extend per site)
delve, testament, moreover, furthermore, unlock, game changer, leverage, seamless, robust, holistic, supercharge, skyrocket, cutting edge, elevate, harness, "in today's…"

## Formatting
- No H1 in the body (the title is the H1). 7+ H2s.
- Each H2 opens with a 25–70 word direct answer (so AI engines can quote it).
- At least one table, one numbered list, one bullet checklist.
- "Frequently asked questions" H2 (5–8 Qs, FAQPage schema matching visible text).
- "Sources" H2 at the end (4+ external links, none to a competitor).
- Exactly three CTA boxes, not adjacent (≥15 lines apart).
