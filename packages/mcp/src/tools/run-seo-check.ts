import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";
import { runDeterministicChecks, aggregate } from "../checker/deterministic.js";
import { runJudgmentChecks } from "../checker/judgment.js";
import type { CheckItem, SeoCheckResult } from "@brandiv/shared";

export const runSeoCheckSchema = {
  pageId: z.string().uuid().describe("The page/draft ID to check"),
  keyword: z.string().min(1).describe("The target keyword for this article"),
};

export async function runSeoCheck(
  ctx: TenantContext,
  args: { pageId: string; keyword: string }
): Promise<SeoCheckResult | { error: string }> {
  return withTenant(ctx, async (client) => {
    // Fetch the draft
    const { rows: pages } = await client.query(
      `SELECT p.id, p.title, p.slug, p.body, p.site_id, p.state,
              s.rule_set_id, s.rule_set_version
       FROM pages p
       JOIN sites s ON s.id = p.site_id
       WHERE p.id = $1`,
      [args.pageId]
    );

    if (pages.length === 0) return { error: "page not found" };
    const page = pages[0];

    if (!page.body) return { error: "page has no body content" };

    // Run deterministic checks
    const deterministicItems: CheckItem[] = runDeterministicChecks({
      title: page.title ?? "",
      slug: page.slug ?? "",
      body: page.body,
      keyword: args.keyword,
    });

    // Run judgment checks (advisory — won't change gate outcome)
    const judgmentItems: CheckItem[] = await runJudgmentChecks({
      title: page.title ?? "",
      body: page.body,
      keyword: args.keyword,
      ruleSetVersion: page.rule_set_version ?? "unknown",
    });

    const items: CheckItem[] = [...deterministicItems, ...judgmentItems];
    const { outcome, score } = aggregate(items);

    const result: SeoCheckResult = {
      outcome,
      score,
      items,
      rule_set_id: page.rule_set_id ?? "",
      rule_set_version: page.rule_set_version ?? "unknown",
      checked_at: new Date().toISOString(),
    };

    // Store the gate run
    await client.query(
      `INSERT INTO gate_runs (workspace_id, page_id, rule_set_id, rule_set_version, layer_results, outcome)
       VALUES (app_workspace_id(), $1, $2, $3, $4, $5)`,
      [
        args.pageId,
        page.rule_set_id,
        page.rule_set_version,
        JSON.stringify(items),
        outcome,
      ]
    );

    // Update page state based on outcome
    if (outcome === "PASS" || outcome === "CONDITIONAL") {
      await client.query(
        "UPDATE pages SET state = 'awaiting_approval' WHERE id = $1",
        [args.pageId]
      );
    } else if (outcome === "FIX") {
      // Check how many gate_fix loops we've had
      const { rows: runs } = await client.query(
        "SELECT COUNT(*) as cnt FROM gate_runs WHERE page_id = $1 AND outcome = 'FIX'",
        [args.pageId]
      );
      const fixCount = parseInt(runs[0].cnt, 10);
      const newState = fixCount >= 2 ? "blocked" : "gate_fix";
      await client.query(
        "UPDATE pages SET state = $1 WHERE id = $2",
        [newState, args.pageId]
      );
    }

    // Audit
    await client.query(
      `INSERT INTO audit_log (workspace_id, actor, action, object, rule_version)
       VALUES (app_workspace_id(), $1, 'run_seo_check', $2, $3)`,
      [ctx.userId, args.pageId, page.rule_set_version]
    );

    return result;
  });
}
