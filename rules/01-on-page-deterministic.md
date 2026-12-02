---
id: on-page-deterministic
version: 2026.12.01
run_by: CRM rules engine (code)
source: SEO System Guide — "Automatic gate rules, exactly"
note: DEFAULT limits; per-site/per-profile config (06, 12) can tune them. "Toggle" rows are house rules, default off for client sites.
---

# On-page deterministic gate rules

FAIL blocks publish. Universal rows apply to every site; **[toggle]** rows apply only when the site turns the house rule on (Brandiv's own sites on by default; clients off).

| Area | Rule | Default | Scope |
| --- | --- | --- | --- |
| Length | Body word count (graphics + link URLs not counted) | ≥ page-type floor = max(type min, top-3 SERP avg) — see `06` | universal |
| Frontmatter | title, slug, category, excerpt, seoTitle, seoDescription, keyword present | required | universal |
| Title | SEO title length | 30–60 chars | universal |
| Description | SEO description length | 70–155 chars | universal |
| Slug | lowercase, hyphens only, filename = slug | ≤ 60 chars | universal |
| Keyword | in title, SEO title, description, slug, first 100 words, 2+ H2s | all | universal |
| Copy | em dash character | 0 | universal |
| Copy | banned words (see `04`) | 0 | universal |
| Copy | placeholder left (`[STORY...]`, `[ASSET...]`) | 0 | universal |
| Structure | H1 in body / H2 count | 0 / ≥ 7 | universal |
| AI answers | first paragraph under each H2 (except FAQ, Sources) | 25–70 words | universal |
| Formats | table, numbered list, bullet list present | ≥ 1 each | universal |
| FAQ | "Frequently asked questions" H2 with H3 questions | 5–8 | per profile |
| Sources | "Sources" H2 after FAQ, external links | ≥ 4 | universal |
| Links | internal links | ≥ 8 | universal |
| Links | links to other articles, each must exist | ≥ 2 | universal |
| Links | internal link to a page that doesn't exist | 0 | universal |
| Reviews policy | best/vs/alternative title → needs "## How we compared" | required | universal |
| Cannibalisation | same keyword as another draft/post | 0 | universal |
| Keyword map | keyword missing from map / owned by another URL / two owners | 0 | universal |
| Stuffing | exact keyword uses per 1,000 words | ≤ 8 | universal |
| Trust | first-hand claims ("we tested", "our clients saw") | flag | checked by AI |
| CTA | call-to-action boxes, ≥ 15 lines apart | per site (Brandiv: exactly 3) | **[toggle]** |
| Links | internal link to the free tool | required | **[toggle]** |
| Pricing | typed price on a line naming the product | 0 (shortcodes only) | **[toggle]** |
| Copy | data/AI vendor named; link to competitor domain | 0 | **[toggle]** |
| Visuals | unique animated cover (else a 1200×630 share image) | per site | **[toggle]** |

Schema is read from the **rendered** page: BlogPosting (author), BreadcrumbList, FAQPage — must parse and match visible text.

## Decisions
- **Word floor is per page type** (`06-page-profiles.md`): the page-type minimum, and — **only when SERP data is available** — also at least the top-3 average. With no SERP provider, the type minimum applies (Claude may estimate the top-3 from its own search, marked approximate). Depth, never padding.
- **House rules are per-site toggles, default off for client sites.** They live in `house_rules` in `12-per-site-config.md`.
