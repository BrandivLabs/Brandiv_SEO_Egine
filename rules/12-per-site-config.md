---
id: per-site-config
version: 2026.12.01
run_by: CRM (config) + Claude (reads over MCP)
note: what differs between sites is config; policy + truth + module-integrity rules are locked
---

# Per-site config

Each site carries a config object. Policy, truth and gate-critical rules are global and locked; these are the knobs.

## House rules (the Brandiv-specific gate items)
Default **off** for client sites, **on** for Brandiv's own. Word floor is per page type (see `06-page-profiles.md`), not a flat 2,000.

```json
{
  "site": "example-dental.com",
  "preset": "local_service",
  "ymyl": true,
  "rule_set": "2026.12.01",
  "voice": {
    "author": { "name": "Real person", "credentials": "DDS", "bio_url": "/team/dr-x" },
    "reviewer_required": true,
    "avoid_words_extra": [],
    "no_em_dash": true
  },
  "house_rules": {
    "cta_boxes": { "mode": "min", "count": 1 },        // Brandiv own: {"mode":"exact","count":3}
    "require_free_tool_link": false,                    // Brandiv own: true
    "price_shortcodes_only": false,                     // true only if the site supports shortcodes
    "block_competitor_links": true,
    "competitor_domains": ["rival.com"],
    "require_animated_cover": false,                    // Brandiv own: true; clients: share image only
    "word_floor_source": "profile"                      // per page-type, max(type_min, top3_avg)
  },
  "page_profiles": {
    "service":  { "require_first_party": true, "required_links": ["/contact"], "cta": "first_screen+after_proof" },
    "location": { "require_unique_local_element": true },
    "article":  { "must_link_money_page": true, "benchmark_band": [0.6, 1.5] }
  },
  "ai_bots": { "answer_bots": "allow", "training_bots": "block", "chosen_by": "owner", "chosen_at": "2026-12-01" },
  "prompt_set": { "size": 30, "engines": ["aio","chatgpt","perplexity","gemini","copilot"], "runs_per_engine": 3 },
  "cadence": { "new_pages_per_week": 3, "auto_publish": false },
  "cost_caps": { "per_site_per_day_usd": 20, "per_article_usd": 3 },
  "index_scope": { "noindex_paths": ["/terms", "/search", "/tag/*"] }
}
```

## Who can change what

| Setting | Who | Limit |
| --- | --- | --- |
| Policy, truth, module-integrity, gate-critical items | Only a new approved global rule set | Locked per site |
| House rules (CTAs, free-tool link, price shortcodes, cover, competitor list) | Admin/strategist | Per site; default off for clients |
| Word floor | Strategist (via page profile) | Never below a real depth check |
| Preset, page profiles, benchmark band | Strategist | Band 0.4–2.0 |
| Cadence | Strategist | Capped by QA capacity + site stage |
| AI-bot policy | Owner only, recorded with a date | Free choice |
| Auto-publish | Earned (20 clean pages; off for money/YMYL) | Never for money/YMYL |
| Cost caps | Admin | Alerts at threshold |
