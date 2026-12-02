---
id: leak-lens
version: 2026.12.01
run_by: Claude (audit) — diagnosis, not an article gate
note: grounded in the 2024 Content Warehouse leak (mid-2023 snapshot). Fields exist; weights do not.
---

# Leak Lens — 9 diagnosis areas

Used at site onboarding and quarterly re-diagnosis. Every finding carries a
**certainty label** and **named evidence**. When in doubt, use the lower label.
Without the data a finding is **"Not assessed: needs X"**, never a guess.

Certainty: `documented` · `strongly_implied` · `inferred` · `unknown`.

| # | Area | Signal | Certainty | Data needed | Legitimate action |
| --- | --- | --- | --- | --- | --- |
| 1 | Demand & click satisfaction | NavBoost (goodClicks/badClicks/lastLongestClicks) | strongly_implied | GSC queries, CTR by position, brand vs non-brand | Build demand off Google; accurate titles; pages that end the search |
| 2 | Site quality & consistency | siteAuthority, NSR, homePageInfo | documented (weight unknown) | Page inventory + traffic, thin/dup count | Prune, merge or improve, not add |
| 3 | Links | sourceType tiers, anchor mismatch, spam detection | documented / inferred | Referring pages, relevance, anchors, velocity | Earn links from relevant, current, ranking pages |
| 4 | Freshness & dates | bylineDate, syntacticDate, semanticDate | strongly_implied | Live page, schema, sitemap lastmod | Consistent dates; change only on a real update |
| 5 | New site & domain | hostAge (sandbox), RegistrationInfo | documented (behaviour unknown) | Domain age & history | Realistic timelines; never buy expired domains |
| 6 | Entities & authors | author, isAuthor, entity mapping | documented (effect inferred) | Bylines, author pages, external footprint | Real authors with a web footprint |
| 7 | Topical focus | siteFocusScore, siteRadius | documented (weight unknown) | Page inventory vs topic | Stay coherent; expand in depth, not scattershot |
| 8 | On-page signals | OriginalContentScore, titlematchScore, contentEffort | documented (weights unknown) | The live page | Front-load key content, main term early, originality, effort |
| 9 | Demotion exposure | Panda, anchor mismatch, exact-match domain, review/location demotions | documented (links inferred) | Page, anchors, domain, review depth | Fix the cause: relevance, UX, over-opt anchors, review depth |

**Output format:** area → evidence → labelled finding → action → priority, led by the one bottleneck.
In client reports, labels become plain confidence language.
