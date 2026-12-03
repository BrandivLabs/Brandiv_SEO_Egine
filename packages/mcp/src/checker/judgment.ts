import type { CheckItem, CheckStatus } from "@brandiv/shared";

interface JudgmentInput {
  title: string;
  body: string;
  keyword: string;
  seoDescription?: string;
  ruleSetVersion: string;
}

type JudgmentItem = CheckItem & { origin: "judgment" };

function judgmentItem(
  area: string,
  rule: string,
  status: CheckStatus,
  detail: string,
  source: string,
  critical: boolean
): JudgmentItem {
  return { area, rule, status, detail, source, critical, origin: "judgment" };
}

const JUDGMENT_PROMPT = `You are an SEO quality auditor for the Brandiv SEO Engine. Evaluate the following article against these judgment criteria. For each item, respond with PASS, FIX, or CONDITIONAL and a brief explanation.

## Criteria

1. **9-Signal Effort Check** (critical): Does the article show genuine editorial effort? Signals: original analysis, specific examples, actionable advice, proper structure, real data, expert perspective, thorough coverage, reader-first tone, no filler. At least 7 of 9 signals must be present to PASS.

2. **Information Gain** (≥2 required): Does the article contain at least 2 of: first-party data, original media/visuals described, specific numbers/stats with sources, real-world examples (not generic)?

3. **Trust Stack / E-E-A-T**: Does the article demonstrate Experience, Expertise, Authoritativeness, and Trustworthiness? Author credentials present or implied? Claims supported?

4. **Query-Answer Alignment**: Do the headings directly address what a searcher for this keyword would want to know? Is the structure reader-first, not keyword-stuffing?

## Article

Title: {{TITLE}}
Keyword: {{KEYWORD}}
Meta Description: {{META_DESCRIPTION}}

Body (first 3000 chars):
{{BODY}}

## Response Format

Respond with exactly 4 lines, one per criterion, in this format:
1. PASS|FIX|CONDITIONAL: explanation
2. PASS|FIX|CONDITIONAL: explanation
3. PASS|FIX|CONDITIONAL: explanation
4. PASS|FIX|CONDITIONAL: explanation`;

function buildPrompt(input: JudgmentInput): string {
  const bodyPreview = input.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 3000);
  return JUDGMENT_PROMPT
    .replace("{{TITLE}}", input.title)
    .replace("{{KEYWORD}}", input.keyword)
    .replace("{{META_DESCRIPTION}}", input.seoDescription ?? "(not provided)")
    .replace("{{BODY}}", bodyPreview);
}

function parseStatus(text: string): CheckStatus {
  const upper = text.trim().toUpperCase();
  if (upper.startsWith("PASS")) return "PASS";
  if (upper.startsWith("FIX")) return "FIX";
  if (upper.startsWith("CONDITIONAL")) return "CONDITIONAL";
  return "NOT_ASSESSED";
}

function parseLlmResponse(response: string): { status: CheckStatus; detail: string }[] {
  const lines = response.split("\n").filter((l) => /^\d+\.\s/.test(l.trim()));
  return lines.map((line) => {
    const match = line.match(/^\d+\.\s*(PASS|FIX|CONDITIONAL)[:\s]*(.*)/i);
    if (match) {
      return { status: parseStatus(match[1]), detail: match[2].trim() };
    }
    return { status: "NOT_ASSESSED" as CheckStatus, detail: line.trim() };
  });
}

const CRITERIA = [
  { area: "Effort", rule: "9-signal effort check", source: "content-audit-gate", critical: true },
  { area: "Information Gain", rule: "≥2 information-gain elements", source: "content-audit-gate", critical: false },
  { area: "Trust", rule: "Trust stack / E-E-A-T signals", source: "content-audit-gate", critical: false },
  { area: "Intent", rule: "Query-answer alignment", source: "content-audit-gate", critical: false },
];

/**
 * Run the judgment layer using an LLM.
 * If ANTHROPIC_API_KEY is not set, all items return NOT_ASSESSED (graceful degradation).
 */
export async function runJudgmentChecks(input: JudgmentInput): Promise<JudgmentItem[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    return CRITERIA.map((c) =>
      judgmentItem(c.area, c.rule, "NOT_ASSESSED", "No API key configured — judgment layer skipped", c.source, c.critical)
    );
  }

  const prompt = buildPrompt(input);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-5-5",
        max_tokens: 500,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return CRITERIA.map((c) =>
        judgmentItem(c.area, c.rule, "NOT_ASSESSED", `API error: ${response.status}`, c.source, c.critical)
      );
    }

    const data = await response.json() as any;
    const text = data.content?.[0]?.text ?? "";
    const parsed = parseLlmResponse(text);

    return CRITERIA.map((c, i) => {
      const p = parsed[i];
      if (!p) {
        return judgmentItem(c.area, c.rule, "NOT_ASSESSED", "no response for this criterion", c.source, c.critical);
      }
      return judgmentItem(c.area, c.rule, p.status, p.detail, c.source, c.critical);
    });
  } catch (err: any) {
    return CRITERIA.map((c) =>
      judgmentItem(c.area, c.rule, "NOT_ASSESSED", `Judgment call failed: ${err.message}`, c.source, c.critical)
    );
  }
}

export { JUDGMENT_PROMPT, buildPrompt };
