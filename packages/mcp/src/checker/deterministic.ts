import type { CheckItem, CheckStatus } from "@brandiv/shared";

interface ArticleInput {
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  slug: string;
  body: string;
  keyword: string;
}

type Item = Omit<CheckItem, "origin"> & { origin: "deterministic" };

function item(
  area: string,
  rule: string,
  status: CheckStatus,
  detail: string,
  source: string,
  critical: boolean
): Item {
  return { area, rule, status, detail, source, critical, origin: "deterministic" };
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractHeadings(body: string): { level: number; text: string }[] {
  const results: { level: number; text: string }[] = [];
  // HTML headings
  const htmlRe = /<h(\d)[^>]*>(.*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = htmlRe.exec(body)) !== null) {
    results.push({ level: parseInt(m[1]), text: stripHtml(m[2]) });
  }
  // Markdown headings (if no HTML ones found)
  if (results.length === 0) {
    for (const line of body.split("\n")) {
      const md = line.match(/^(#{1,6})\s+(.+)/);
      if (md) results.push({ level: md[1].length, text: md[2].trim() });
    }
  }
  return results;
}

function countLinks(body: string, type: "internal" | "external", domain?: string): number {
  const re = /<a\s[^>]*href=["']([^"']+)["'][^>]*>/gi;
  let count = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const href = m[1];
    const isInternal = href.startsWith("/") || (domain && href.includes(domain));
    if (type === "internal" && isInternal) count++;
    if (type === "external" && !isInternal && href.startsWith("http")) count++;
  }
  return count;
}

function keywordInFirst100Words(plaintext: string, keyword: string): boolean {
  const words = plaintext.split(/\s+/).slice(0, 100).join(" ").toLowerCase();
  return words.includes(keyword.toLowerCase());
}

function keywordDensityPer1000(plaintext: string, keyword: string): number {
  const words = plaintext.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const kw = keyword.toLowerCase();
  const matches = plaintext.toLowerCase().split(kw).length - 1;
  return (matches / words.length) * 1000;
}

function extractParagraphs(body: string): string[] {
  // Split on block-level boundaries: headings, blank lines, block tags
  const blocks = body
    .replace(/<\/?(?:h[1-6]|table|ul|ol|li|tr|td|th|thead|tbody|blockquote|pre|code|script|style|div|section|article|header|footer|nav|aside|figure|figcaption|details|summary)[^>]*>/gi, "\n\n")
    .split(/\n\s*\n/)
    .map((b) => stripHtml(b).trim())
    .filter((b) => b.length > 0 && countWords(b) > 3);
  return blocks;
}

function extractNumbers(text: string): string[] {
  // Match standalone numbers, percentages, currency amounts, dates with numbers
  const re = /(?:\$|€|£)?\d[\d,]*(?:\.\d+)?%?/g;
  const matches = text.match(re) ?? [];
  // Filter out very small numbers that are unlikely to need sourcing (1, 2, 3)
  return matches.filter((m) => {
    const n = parseFloat(m.replace(/[$€£,%]/g, ""));
    return !isNaN(n) && n > 10;
  });
}

function hasSourceNearNumber(body: string, num: string): boolean {
  // Check if a source/citation/link appears near the number
  const idx = body.indexOf(num);
  if (idx === -1) return false;
  const context = body.slice(Math.max(0, idx - 300), Math.min(body.length, idx + 300));
  return /<a\s/i.test(context) ||
    /\bsource[sd]?\b/i.test(context) ||
    /\baccording to\b/i.test(context) ||
    /\bcited?\b/i.test(context) ||
    /\breport(?:ed|s)?\b/i.test(context) ||
    /\bstudy\b/i.test(context) ||
    /\bsurvey\b/i.test(context) ||
    /\bdata\s+from\b/i.test(context);
}

export function runDeterministicChecks(input: ArticleInput): Item[] {
  const items: Item[] = [];
  const src = "on-page-deterministic";
  const plainBody = stripHtml(input.body);
  const wordCount = countWords(plainBody);
  const headings = extractHeadings(input.body);
  const kw = input.keyword.toLowerCase();

  // --- Title / SEO Title ---
  const seoTitle = input.seoTitle ?? input.title;
  const titleLen = seoTitle.length;
  if (titleLen < 30 || titleLen > 60) {
    items.push(item("Title", "SEO title length 30-60 chars", "FIX", `${titleLen} chars`, src, false));
  } else {
    items.push(item("Title", "SEO title length 30-60 chars", "PASS", `${titleLen} chars`, src, false));
  }

  // Keyword in title
  if (!seoTitle.toLowerCase().includes(kw)) {
    items.push(item("Keyword", "Keyword in SEO title", "FIX", "keyword not in title", src, false));
  } else {
    items.push(item("Keyword", "Keyword in SEO title", "PASS", "present", src, false));
  }

  // --- Meta description ---
  if (!input.seoDescription) {
    items.push(item("Description", "SEO description present", "FIX", "missing", src, false));
  } else {
    const descLen = input.seoDescription.length;
    if (descLen < 70 || descLen > 155) {
      items.push(item("Description", "SEO description 70-155 chars", "FIX", `${descLen} chars`, src, false));
    } else {
      items.push(item("Description", "SEO description 70-155 chars", "PASS", `${descLen} chars`, src, false));
    }
    if (!input.seoDescription.toLowerCase().includes(kw)) {
      items.push(item("Keyword", "Keyword in meta description", "FIX", "missing", src, false));
    } else {
      items.push(item("Keyword", "Keyword in meta description", "PASS", "present", src, false));
    }
  }

  // --- Slug ---
  const slugLen = input.slug.length;
  if (slugLen > 60) {
    items.push(item("Slug", "Slug ≤60 chars", "FIX", `${slugLen} chars`, src, false));
  } else {
    items.push(item("Slug", "Slug ≤60 chars", "PASS", `${slugLen} chars`, src, false));
  }
  if (input.slug !== input.slug.toLowerCase() || !/^[a-z0-9-]+$/.test(input.slug)) {
    items.push(item("Slug", "Slug lowercase, hyphens only", "FIX", input.slug, src, false));
  } else {
    items.push(item("Slug", "Slug lowercase, hyphens only", "PASS", "valid", src, false));
  }
  if (!input.slug.toLowerCase().includes(kw.replace(/\s+/g, "-"))) {
    items.push(item("Keyword", "Keyword in slug", "CONDITIONAL", "keyword not in slug", src, false));
  } else {
    items.push(item("Keyword", "Keyword in slug", "PASS", "present", src, false));
  }

  // --- Keyword in first 100 words ---
  if (!keywordInFirst100Words(plainBody, input.keyword)) {
    items.push(item("Keyword", "Keyword in first 100 words", "FIX", "missing", src, false));
  } else {
    items.push(item("Keyword", "Keyword in first 100 words", "PASS", "present", src, false));
  }

  // --- Keyword stuffing ---
  const densityPer1k = keywordDensityPer1000(plainBody, input.keyword);
  if (densityPer1k > 8) {
    items.push(item("Stuffing", "Keyword uses ≤8 per 1,000 words", "FIX", `${densityPer1k.toFixed(1)}/1k`, src, false));
  } else {
    items.push(item("Stuffing", "Keyword uses ≤8 per 1,000 words", "PASS", `${densityPer1k.toFixed(1)}/1k`, src, false));
  }

  // --- Heading structure ---
  const h1s = headings.filter((h) => h.level === 1);
  const h2s = headings.filter((h) => h.level === 2);

  if (h1s.length !== 0) {
    items.push(item("Structure", "No H1 in body (H1 is the title)", "FIX", `${h1s.length} H1(s) found in body`, src, false));
  } else {
    items.push(item("Structure", "No H1 in body", "PASS", "none", src, false));
  }

  if (h2s.length < 7) {
    items.push(item("Structure", "≥7 H2 headings", "FIX", `${h2s.length} H2s`, src, false));
  } else {
    items.push(item("Structure", "≥7 H2 headings", "PASS", `${h2s.length} H2s`, src, false));
  }

  // Keyword in ≥2 H2s
  const h2sWithKw = h2s.filter((h) => h.text.toLowerCase().includes(kw));
  if (h2sWithKw.length < 2) {
    items.push(item("Keyword", "Keyword in ≥2 H2 headings", "FIX", `${h2sWithKw.length} H2s`, src, false));
  } else {
    items.push(item("Keyword", "Keyword in ≥2 H2 headings", "PASS", `${h2sWithKw.length} H2s`, src, false));
  }

  // --- Links ---
  const internalLinks = countLinks(input.body, "internal");
  if (internalLinks < 8) {
    items.push(item("Links", "≥8 internal links", "FIX", `${internalLinks} found`, src, false));
  } else {
    items.push(item("Links", "≥8 internal links", "PASS", `${internalLinks} found`, src, false));
  }

  const externalLinks = countLinks(input.body, "external");
  if (externalLinks < 1) {
    items.push(item("Links", "≥1 external link", "FIX", `${externalLinks} found`, src, false));
  } else {
    items.push(item("Links", "≥1 external link", "PASS", `${externalLinks} found`, src, false));
  }

  // --- Sources section ---
  const hasSourcesH2 = h2s.some((h) => /sources/i.test(h.text));
  if (!hasSourcesH2) {
    items.push(item("Sources", "Sources H2 section present", "FIX", "missing", src, false));
  } else {
    items.push(item("Sources", "Sources H2 section present", "PASS", "present", src, false));
  }

  // --- Placeholders ---
  const placeholderRe = /\[(STORY|ASSET|IMAGE|TODO|TBD|PLACEHOLDER)[^\]]*\]/gi;
  const placeholders = plainBody.match(placeholderRe);
  if (placeholders && placeholders.length > 0) {
    items.push(item("Copy", "No placeholders left", "FIX", `${placeholders.length}: ${placeholders.slice(0, 3).join(", ")}`, src, true));
  } else {
    items.push(item("Copy", "No placeholders left", "PASS", "none", src, true));
  }

  // --- Em dash ---
  if (plainBody.includes("—")) {
    items.push(item("Copy", "No em dash characters", "FIX", "em dash found", src, false));
  } else {
    items.push(item("Copy", "No em dash characters", "PASS", "none", src, false));
  }

  // --- Formats (table, numbered list, bullet list) ---
  const hasTable = /<table/i.test(input.body) || /\|.*\|.*\|/.test(input.body);
  const hasOl = /<ol/i.test(input.body) || /^\d+\.\s/m.test(input.body);
  const hasUl = /<ul/i.test(input.body) || /^[-*]\s/m.test(input.body);
  if (!hasTable) items.push(item("Formats", "≥1 table", "FIX", "missing", src, false));
  else items.push(item("Formats", "≥1 table", "PASS", "present", src, false));
  if (!hasOl) items.push(item("Formats", "≥1 numbered list", "FIX", "missing", src, false));
  else items.push(item("Formats", "≥1 numbered list", "PASS", "present", src, false));
  if (!hasUl) items.push(item("Formats", "≥1 bullet list", "FIX", "missing", src, false));
  else items.push(item("Formats", "≥1 bullet list", "PASS", "present", src, false));

  // --- Paragraph length (no paragraph >120 words) ---
  const paragraphs = extractParagraphs(input.body);
  const longParas = paragraphs.filter((p) => countWords(p) > 120);
  if (longParas.length > 0) {
    items.push(item("Readability", "No paragraph >120 words", "FIX",
      `${longParas.length} paragraph(s) over 120 words (longest: ${Math.max(...longParas.map(countWords))} words)`, src, false));
  } else {
    items.push(item("Readability", "No paragraph >120 words", "PASS",
      `all ${paragraphs.length} paragraphs within limit`, src, false));
  }

  // --- Answer block (25-70 word paragraph under first H2) ---
  if (h2s.length > 0) {
    const firstH2 = h2s[0];
    const h2Idx = input.body.toLowerCase().indexOf(firstH2.text.toLowerCase());
    if (h2Idx >= 0) {
      const afterH2 = input.body.slice(h2Idx + firstH2.text.length);
      const afterParas = extractParagraphs(afterH2);
      const firstPara = afterParas[0];
      if (firstPara) {
        const wc = countWords(firstPara);
        if (wc >= 25 && wc <= 70) {
          items.push(item("AI Answers", "Answer block 25-70 words under first H2", "PASS", `${wc} words`, src, false));
        } else {
          items.push(item("AI Answers", "Answer block 25-70 words under first H2", "FIX", `${wc} words (need 25-70)`, src, false));
        }
      } else {
        items.push(item("AI Answers", "Answer block 25-70 words under first H2", "FIX", "no paragraph found after first H2", src, false));
      }
    } else {
      items.push(item("AI Answers", "Answer block 25-70 words under first H2", "NOT_ASSESSED", "could not locate H2 in body", src, false));
    }
  }

  // --- Table of contents ---
  const hasToc = /table.of.contents|toc/i.test(input.body) ||
    /<nav[^>]*class="[^"]*toc/i.test(input.body) ||
    /id="toc"/i.test(input.body) ||
    (/<a[^>]*href="#[^"]*"[^>]*>/gi.exec(input.body)?.length ?? 0) >= 3;
  if (!hasToc && wordCount > 1500) {
    items.push(item("Structure", "Table of contents present (>1500 words)", "FIX", "missing for long article", src, false));
  } else if (wordCount > 1500) {
    items.push(item("Structure", "Table of contents present (>1500 words)", "PASS", "found", src, false));
  }

  // --- Number guard (critical) — every significant number must be sourced ---
  const numbers = extractNumbers(plainBody);
  if (numbers.length > 0) {
    const unsourced = numbers.filter((n) => !hasSourceNearNumber(input.body, n));
    if (unsourced.length > 0) {
      items.push(item("Sources", "Every number sourced (number guard)", "FIX",
        `${unsourced.length} unsourced number(s): ${unsourced.slice(0, 5).join(", ")}`, src, true));
    } else {
      items.push(item("Sources", "Every number sourced (number guard)", "PASS",
        `all ${numbers.length} numbers appear sourced`, src, true));
    }
  } else {
    items.push(item("Sources", "Every number sourced (number guard)", "PASS", "no significant numbers found", src, true));
  }

  // --- JSON-LD schema (critical) ---
  const hasJsonLd = /application\/ld\+json/i.test(input.body);
  if (!hasJsonLd) {
    items.push(item("Schema", "JSON-LD present", "FIX", "no application/ld+json found", src, true));
  } else {
    items.push(item("Schema", "JSON-LD present", "PASS", "found", src, true));
  }

  return items;
}

/**
 * Aggregate gate outcome from deterministic items ONLY.
 * Judgment items are advisory and never change the gate decision.
 */
export function aggregate(allItems: CheckItem[]): { outcome: CheckStatus; score: number } {
  // Only deterministic items determine the gate outcome
  const gateItems = allItems.filter((i) => i.origin === "deterministic");

  // If no deterministic items (shouldn't happen), fall back to all
  const items = gateItems.length > 0 ? gateItems : allItems;

  const hasCriticalFix = items.some((i) => i.critical && i.status === "FIX");
  if (hasCriticalFix) return { outcome: "FIX", score: 0 };

  const hasNotAssessed = items.some((i) => i.status === "NOT_ASSESSED");
  if (hasNotAssessed) return { outcome: "NOT_ASSESSED", score: 0 };

  const hasFix = items.some((i) => i.status === "FIX");
  if (hasFix) return { outcome: "FIX", score: 0 };

  const hasConditional = items.some((i) => i.status === "CONDITIONAL");
  const passCount = items.filter((i) => i.status === "PASS").length;
  const score = Math.round((passCount / items.length) * 100);

  if (hasConditional) return { outcome: "CONDITIONAL", score };
  return { outcome: "PASS", score };
}
