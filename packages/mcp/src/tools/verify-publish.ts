import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";
import { runDeterministicChecks, aggregate } from "../checker/deterministic.js";

export const verifyPublishSchema = {
  pageId: z.string().uuid().describe("The page ID to verify post-publish"),
};

/**
 * Post-publish verification: fetches the live page from its published URL,
 * re-runs the deterministic checker on the fetched content, and rolls back
 * to 'drafted' if the check fails.
 */
export async function verifyPublish(
  ctx: TenantContext,
  args: { pageId: string }
) {
  return withTenant(ctx, async (client) => {
    const { rows: pages } = await client.query(
      `SELECT p.id, p.title, p.slug, p.body, p.state, p.published_url,
              p.site_id, s.domain, s.rule_set_version
       FROM pages p
       JOIN sites s ON s.id = p.site_id
       WHERE p.id = $1`,
      [args.pageId]
    );

    if (pages.length === 0) return { error: "page not found" };
    const page = pages[0];

    if (!page.published_url) {
      return { error: "page has no published URL — publish first" };
    }

    // Fetch the live page
    let liveHtml: string;
    try {
      const response = await fetch(page.published_url, {
        headers: { "User-Agent": "BrandivSEOEngine/0.1 (post-publish-verify)" },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        return {
          verified: false,
          error: `fetch failed: HTTP ${response.status}`,
          action: "none — could not fetch page",
        };
      }
      liveHtml = await response.text();
    } catch (err: any) {
      return {
        verified: false,
        error: `fetch failed: ${err.message}`,
        action: "none — could not fetch page",
      };
    }

    // Extract the keyword from the most recent gate run
    const { rows: gateRows } = await client.query(
      `SELECT layer_results FROM gate_runs
       WHERE page_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [args.pageId]
    );

    // Try to find the keyword from the gate results or task
    let keyword = "";
    const { rows: taskRows } = await client.query(
      `SELECT keyword FROM tasks WHERE draft_id = $1 AND keyword IS NOT NULL LIMIT 1`,
      [args.pageId]
    );
    if (taskRows.length > 0) {
      keyword = taskRows[0].keyword;
    }

    // Run deterministic checks on the live content
    const items = runDeterministicChecks({
      title: page.title ?? "",
      slug: page.slug ?? "",
      body: liveHtml,
      keyword: keyword || "verify",
    });

    const { outcome, score } = aggregate(items);

    // Store the verification gate run
    await client.query(
      `INSERT INTO gate_runs (workspace_id, page_id, rule_set_version, layer_results, outcome, audit_result_line)
       VALUES (app_workspace_id(), $1, $2, $3, $4, 'post-publish-verify')`,
      [args.pageId, page.rule_set_version, JSON.stringify(items), outcome]
    );

    // If verification fails, roll back to drafted
    if (outcome === "FIX") {
      await client.query(
        "UPDATE pages SET state = 'drafted', updated_at = now() WHERE id = $1",
        [args.pageId]
      );

      await client.query(
        `INSERT INTO audit_log (workspace_id, actor, action, object)
         VALUES (app_workspace_id(), $1, 'verify_publish_failed', $2)`,
        [ctx.userId, args.pageId]
      );

      return {
        verified: false,
        outcome,
        score,
        failedItems: items.filter((i) => i.status === "FIX").length,
        action: "rolled back to drafted",
      };
    }

    await client.query(
      "UPDATE pages SET state = 'monitoring', updated_at = now() WHERE id = $1",
      [args.pageId]
    );

    await client.query(
      `INSERT INTO audit_log (workspace_id, actor, action, object)
       VALUES (app_workspace_id(), $1, 'verify_publish_passed', $2)`,
      [ctx.userId, args.pageId]
    );

    return {
      verified: true,
      outcome,
      score,
      action: "moved to monitoring",
    };
  });
}
