# Spike 0.2 — Judgment-Grader Execution Path Decision

**Date:** 2026-12-03
**Status:** Decided

## Decision

**Advisory LLM grader with scoped API key**, not human sign-off for the judgment layer.

## Context

The checker has two layers:
1. **Deterministic** (code, no LLM) — the machine gate decision. PASS/FIX is final.
2. **Judgment** (advisory) — evaluates subjective quality signals that code can't check.

The question: how does the judgment layer execute?

## Options Evaluated

### Option A: Scoped Advisory API Key
- A workspace-scoped Anthropic API key calls Claude to evaluate judgment items
- Results are **advisory only** — recorded with `origin: "judgment"`, never flip a deterministic FIX to PASS
- The judgment items are displayed alongside deterministic results for human review
- Key is stored encrypted (AES-256-GCM, same as connector secrets)

### Option B: Human Sign-Off
- A human reviewer manually evaluates each judgment item in the CRM
- Slower, but no API cost and no risk of AI grading AI

## Why Option A

1. **Speed**: The whole point of the SEO engine is to accelerate the content workflow. Human sign-off on judgment items creates a bottleneck that defeats the purpose.

2. **Advisory, not authoritative**: Judgment items can never override deterministic checks. A judgment PASS on "effort signals" doesn't bypass a deterministic FIX on "unsourced numbers." The LLM is a second pair of eyes, not the gatekeeper.

3. **Scoped risk**: The API key is per-workspace, encrypted at rest, and only used for the judgment call — not for content generation. If the judgment layer is wrong, the worst case is a misleading advisory note; the deterministic gate still holds.

4. **Auditability**: Every judgment call is logged in `gate_runs.layer_results` with `origin: "judgment"`, the prompt used, and the model response. A human can audit any judgment decision.

5. **Cost**: Judgment checks run once per gate run (not per edit). A single Claude Haiku call per article check is negligible cost.

## Safeguards

- Judgment items are marked `origin: "judgment"` and displayed separately in the CRM
- Judgment FIX never changes the gate outcome if deterministic says PASS
- Judgment PASS never changes the gate outcome if deterministic says FIX
- The judgment prompt is versioned alongside the rule set
- YMYL content still requires human review before publish (enforced in `publish_to_wordpress`)

## Implementation

- New file: `packages/mcp/src/checker/judgment.ts`
- Accepts article input + rule set context
- Returns `CheckItem[]` with `origin: "judgment"`
- Called from `run_seo_check` after deterministic checks
- If no API key is configured, judgment items return `NOT_ASSESSED` (graceful degradation)
- Aggregation: deterministic items determine PASS/FIX; judgment items are appended as advisory

## Judgment Items (Phase 3.9)

From `rules/00-seo-checklist.md`:
1. **9-signal effort check** (critical, judge) — passes/fails on effort signals
2. **Information-gain elements** (judge) — ≥2 of: first-party data, original media, specifics, real examples
3. **Answer block + query-shaped headings** (code+judge) — code checks structure, judge evaluates quality
4. **Trust stack** (judge) — author credibility, E-E-A-T signals present
