---
id: measurement-and-revenue
version: 2026.12.01
run_by: CRM (ingest + reporting)
part: method
note: rung 1 — you can't prioritise blind; reports lead with $, not position
---

# Measurement & revenue

Ties the work to leads and revenue, not just rankings.

## Rung 1 prerequisite
A site isn't fully "active" until we can see **leads or sales by landing page**. Sources:
- **GA4** key events by URL.
- **CRM / call tracking** — lead source + landing page, lead quality, closed revenue.
- **AI referrals** — traffic from AI answer engines, tagged.

## Data we store
- `search_metrics(url, query, date, impressions, clicks, position, brand_flag)`
- `conversions(url, date, key_event, value, source)` — GA4, CRM, AI referral
- `lead_quality(url, lead_id, stage, revenue)` — joined from the CRM/call tracking

## Leading indicators (weekly)
Indexing status, positions for target clusters, CTR vs the site's own curve, new/lost links, crawl errors.

## Lagging indicators (monthly)
Organic clicks, conversions and **revenue by landing page**, branded-search trend, AI citations.

## The outcome loop (closes the Goodhart gap)
- For each published URL, snapshot rank + clicks + conversions at **28 / 60 / 90 days**.
- Flag **"passed the gate but didn't rank"** as a first-class metric.
- Feed back which checks actually predicted wins, so the checker stays a floor, not the goal.

## Reporting
- Client reports **lead with leads/revenue**, then rankings/traffic, with plain-language confidence labels (not certainty jargon).
- A "what we did / what moved" narrative per period. White-label, scheduled, shareable.
