---
id: demand-and-keyword-map
version: 2026.12.01
run_by: Claude (research) + CRM (map table)
source: SEO System Guide — keyword research + keyword map
part: method
---

# Demand map, keyword research & the map

## Step 1 — find the keywords
1. **Seed list** — core services/products and their obvious searches.
2. **Expand** — modifiers, related terms, autocomplete.
3. **What already works** — GSC queries already earning impressions.
4. **Competitor gap** — terms competitors rank for that we don't.
5. **Real questions** — People Also Ask, forums, review sites, the team's inbox.
6. **Local & long-tail** — "near me", city, and specific long-tail.

### Score every keyword
| Factor | How to judge | Weight |
| --- | --- | --- |
| Business value | Would the searcher buy/book/sign up? Buy intent highest | High |
| Winnability | Who ranks now — big brands/Wikipedia = hard; forums/thin = winnable | High |
| Volume | Monthly searches (labelled source + date); low volume + high intent still counts | Medium |
| Gap | Something the top 10 miss that we can give (data, tool, example, local) | Medium |
| Fit | Does it belong on this site? Traffic-only topics rejected | **Must pass** |

### Group keywords into pages
- If the top-10 results for two keywords share **4+ URLs**, Google treats them as one topic → **one page**.
- Each group = one row in the keyword map (one primary + variants). Shared-theme groups → a cluster with one hub.

## Step 2 — research the topic
1. Read the results page (top 5–10: title, type, length, coverage; SERP features; intent, winning format, the gap).
2. Mine 15–30 real questions (every forum claim needs a thread link).
3. Build the entity map (entities + attributes with sources + how they connect).
4. Classify intent & cluster (4+ shared URLs → one page).
5. Pick keywords: one primary a young domain can win + 4–8 secondary; check the map first.
6. Validate volume honestly (label source + date; compare to GSC after publishing).

**Research brief (stored per topic):** primary keyword (country), volume (source/date), secondary keywords, real questions (with links), intent, winning format, top results + coverage, gap/angle, entities + attributes (sources), hub, siblings, money page, sources to cite (opened), assets needed from a human.

## Keyword map & overlap
- **Rule: no two pages compete for the same search.** Each page owns one primary query + close variants.
- DB table with a **unique index on (site_id, keyword)** — two owners for one keyword is impossible; the gate reads it live.
- Before writing: if a URL already owns the keyword/variant, improve that page instead.
- Overlap found later: merge the weaker page into the owner, **308 redirect**, set old to draft → retired, repoint internal links.
