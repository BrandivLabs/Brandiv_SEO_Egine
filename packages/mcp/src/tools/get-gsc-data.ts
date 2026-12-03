import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const getGscDataSchema = {
  siteId: z.string().uuid().describe("The site ID"),
  keyword: z
    .string()
    .optional()
    .describe("Filter to a specific keyword (optional)"),
  days: z
    .number()
    .int()
    .min(1)
    .max(90)
    .default(28)
    .describe("Number of days of data to return (default 28, max 90)"),
};

/**
 * Returns GSC performance data for a site.
 *
 * Phase 2 stub: the real GSC integration (Phase 5, nightly ingest pipeline)
 * will populate a gsc_performance table. For now we return keyword_map data
 * as a stand-in and note that live GSC data is not yet connected.
 */
export async function getGscData(
  ctx: TenantContext,
  args: { siteId: string; keyword?: string; days?: number }
) {
  return withTenant(ctx, async (client) => {
    const { rows: siteRows } = await client.query(
      `SELECT id, domain FROM sites WHERE id = $1`,
      [args.siteId]
    );
    if (siteRows.length === 0) return { error: "site not found" };

    const params: string[] = [args.siteId];
    let keywordFilter = "";
    if (args.keyword) {
      params.push(args.keyword);
      keywordFilter = `AND keyword ILIKE '%' || $${params.length} || '%'`;
    }

    const { rows: keywords } = await client.query(
      `SELECT keyword, owner_url, status, intent,
              priority_v, priority_w, priority_c, priority_e
       FROM keyword_map
       WHERE site_id = $1 ${keywordFilter}
       ORDER BY priority_v DESC NULLS LAST
       LIMIT 100`,
      params
    );

    // Count published pages to give a content coverage picture
    const { rows: coverageRows } = await client.query(
      `SELECT
         COUNT(*) FILTER (WHERE state IN ('published','monitoring')) AS published,
         COUNT(*) FILTER (WHERE state = 'drafted') AS drafted,
         COUNT(*) FILTER (WHERE state = 'planned') AS planned
       FROM pages WHERE site_id = $1`,
      [args.siteId]
    );

    return {
      domain: siteRows[0].domain,
      note: "Live GSC data integration is not yet connected. Showing keyword map and content coverage as a stand-in. GSC ingest pipeline is planned for Phase 5.",
      keywords,
      keyword_count: keywords.length,
      content_coverage: coverageRows[0] ?? { published: 0, drafted: 0, planned: 0 },
      requested_days: args.days ?? 28,
    };
  });
}
