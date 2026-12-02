---
id: page-profiles
version: 2026.12.01
run_by: Claude + checker (overrides defaults per page type)
---

# Page-type profiles

Each page type sets its own word floor and which house rules apply. The floor is the
**greater of the type minimum and the top-3 SERP average** — depth, never padding.
"House rules" = the Brandiv-specific gate items (exactly-3 CTAs, free-tool link, price
shortcodes, animated cover); default **off** for client sites unless the site turns them on.

| Page type | Word floor | FAQ/Sources | House rules | Notes |
| --- | --- | --- | --- | --- |
| article / blog | max(1,200, top-3 avg) | yes | as site sets | must link hub + 2 siblings + money page; ≥2 info-gain elements |
| money / service | 600–1,000 | optional | CTA required (count per site) | funnel: offer, proof, comparison, steps, CTA; require_first_party |
| location | 500+ | optional | off | require_unique_local_element; no doorway duplication |
| comparison ("best/vs") | match SERP | yes | "## How we compared" required | honest method, what wasn't tested |
| product (ecommerce) | unique, no fixed floor | optional | off | product schema; review depth honest; batch edits with backups |
| category / collection | short, intent = browse | no | off | control faceted nav (noindex thin facets) |
| free tool | minimal copy | optional | tool-specific | answers a search directly; earns links |
| saas_b2b | match SERP | yes | as site sets | real proof (data, logos, cases) |
| ymyl | match SERP | yes | off | credentialed reviewer required; conservative claims; sources on every claim |

## Overridable limits
- Word floor: a profile may lower the type minimum, but never below a real depth check.
- Benchmark band: 0.4–2.0 only.
- Policy, truth and module-integrity rules are **not** overridable here.
