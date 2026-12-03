import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const getSiteContextSchema = {
  siteId: z.string().uuid().describe("The site ID to get context for"),
};

export async function getSiteContext(
  ctx: TenantContext,
  args: { siteId: string }
) {
  return withTenant(ctx, async (client) => {
    // Site basics + voice profile
    const { rows: siteRows } = await client.query(
      `SELECT s.id, s.domain, s.connector_kind, s.preset, s.ymyl,
              s.rule_set_version, s.autonomy_state, s.voice_profile_id,
              c.name AS client_name
       FROM sites s
       JOIN clients c ON c.id = s.client_id
       WHERE s.id = $1`,
      [args.siteId]
    );
    if (siteRows.length === 0) return { error: "site not found" };
    const site = siteRows[0];

    // Keyword map for this site
    const { rows: keywords } = await client.query(
      `SELECT keyword, cluster_id, owner_url, page_type, intent,
              priority_v, priority_w, priority_c, priority_e, status
       FROM keyword_map
       WHERE site_id = $1
       ORDER BY priority_v DESC NULLS LAST, keyword ASC
       LIMIT 200`,
      [args.siteId]
    );

    // Recent pages (published + drafted) for internal linking context
    const { rows: pages } = await client.query(
      `SELECT id, title, slug, state, published_url, type
       FROM pages
       WHERE site_id = $1 AND state IN ('published', 'monitoring', 'drafted', 'awaiting_approval')
       ORDER BY updated_at DESC
       LIMIT 100`,
      [args.siteId]
    );

    // Active tasks for this site
    const { rows: tasks } = await client.query(
      `SELECT id, type, keyword, state, acceptance_criteria
       FROM tasks
       WHERE site_id = $1 AND state IN ('open', 'in_progress')
       ORDER BY created_at DESC
       LIMIT 50`,
      [args.siteId]
    );

    return {
      site,
      keyword_map: keywords,
      keyword_count: keywords.length,
      existing_pages: pages,
      page_count: pages.length,
      active_tasks: tasks,
    };
  });
}
