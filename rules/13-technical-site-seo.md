---
id: technical-site-seo
version: 2026.12.01
run_by: CRM daily crawl (code)
source: SEO System Guide — "Technical site SEO" + "Audit the whole website first"
part: engine
---

# Technical site SEO

Content doesn't rank on a broken site. The engine checks every one of these for every connected site in its daily crawl.

| Check | Rule | How the engine tests it |
| --- | --- | --- |
| Index scope | Only main/money pages, tools and published articles indexed. Help, terms, checkout, filters, private = noindex,follow | Compare each URL's robots meta + x-robots-tag with the site's scope |
| Sitemap | Every indexable page in the sitemap; no noindex/redirected/404 URLs in it | Crawl sitemap, then internal links; report both diffs |
| robots.txt | Blocks private areas only; points to the sitemap | Fetch + diff vs last version; alert on change |
| Status codes | Sitemap pages 200; missing = real 404; no 5xx | Request every URL as Googlebot |
| Redirects | http→https, www→bare (or reverse), trailing slash — all permanent, single-hop | Follow chain; flag 302s and chains > 1 hop |
| Canonical | Every indexable page self-references canonical | Parse `link rel=canonical` |
| On-page basics | One H1, meta description, share image, unique title < ~60 chars | Parse each page; flag duplicates |
| Structured data | JSON-LD parses + matches visible page (BlogPosting, BreadcrumbList, FAQPage, Organization) | Parse each block; compare FAQ to page |
| Links & assets | No broken internal links/images; every image has alt | Request every linked URL + asset once |
| Speed | Core Web Vitals pass on mobile | PageSpeed Insights API on key templates; CrUX field data |
| AI crawlers | llms.txt lists indexed pages only | Diff its URLs vs the sitemap |
| Private areas | Gated content sends noindex header + meta + robots block | Check all three on every gated path |

## Audit the whole site first (onboarding gate)
Before the engine writes or publishes anything new on a site, it audits everything already there:

- **Full site audit** — every page: status codes, noindex, canonicals, sitemap, robots.txt, redirects, broken links/images, structured data, speed.
- **Old content audit** — every existing post/page runs through the full checklist (`00`–`03`) and Google policy (`05`).
- Problems are fixed/merged first; only then does the daily routine begin, so the site is clean from day one.

Notes: FAQ rich results were retired 15 Jun 2026 — keep FAQs for readers, passage ranking and AI answers. AI Overviews need no special markup: answer-first paragraphs, plain-HTML tables/lists, internal links, matching structured data.
