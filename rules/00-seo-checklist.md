---
id: master-checklist
version: 2026.12.01
applies_to: all articles
result: PASS | FIX | CONDITIONAL
---

# Master article checklist

Every article runs through this before it can be published. Items are tagged
**[code]** (deterministic, run in the CRM) or **[judge]** (run by a Claude grading step,
separate from the writer). A **[critical]** item that fails forces **FIX** — no publish.

## 1. Intent & targeting

- [ ] **[judge][critical]** Matches the dominant intent of the live SERP for the target keyword.
- [ ] **[code]** One owner URL per keyword cluster (no cannibalisation against the keyword map).
- [ ] **[judge]** Format matches what wins the SERP (guide / list / comparison / product).

## 2. On-page (see `01-on-page-deterministic.md` for thresholds)

- [ ] **[code]** Focus keyword in: SEO title, URL/slug, first 10% of content, ≥1 subheading, meta description, ≥1 image ALT.
- [ ] **[code]** Keyword density within band (1–1.5%); not stuffed.
- [ ] **[code]** Title and meta description within length limits.
- [ ] **[code]** Content length meets the page-type tier.
- [ ] **[code]** ≥1 internal link, ≥1 external link, ≥1 dofollow external link.
- [ ] **[code]** No paragraph over 120 words; has a table of contents where the profile requires it.

## 3. Effort & originality (money pages need 2+ — see gate layer 3)

- [ ] **[judge][critical]** Passes the 9-signal effort check (pass/fail, never a score).
- [ ] **[judge]** Carries ≥2 information-gain elements (first-party data, original media, specifics, real examples).
- [ ] **[code][critical]** Every number maps to a fetched, confirmed source or client first-party data (number guard).

## 4. AI / citation layer

- [ ] **[code]** Has an answer block near the top that directly answers the query.
- [ ] **[code]** Query-shaped headings and sourced facts.
- [ ] **[judge]** Entity clarity (who/what, with real credentials where relevant).

## 5. Trust & conversion

- [ ] **[judge]** Real trust signals only (no fabricated reviews, stats or credentials).
- [ ] **[code]** Required links present (e.g. `/contact`) and CTA placed per the page profile.
- [ ] **[judge][critical]** YMYL pages reviewed by a credentialed person.

## 6. Schema & technical

- [ ] **[code][critical]** JSON-LD present, valid, and consistent with the visible page (no invented facts).
- [ ] **[code]** Canonical correct; page indexable (no accidental noindex).

## Scoring

- Any **[critical]** FIX → overall **FIX**.
- Non-critical items failing → **CONDITIONAL** with the list.
- Missing data for a check → **NOT ASSESSED: needs X**, never a pass.
- All pass → **PASS**.
