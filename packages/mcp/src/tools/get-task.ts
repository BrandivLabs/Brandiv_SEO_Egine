import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const getTaskSchema = {
  taskId: z.string().uuid().describe("The task ID to retrieve"),
};

export async function getTask(
  ctx: TenantContext,
  args: { taskId: string }
) {
  return withTenant(ctx, async (client) => {
    const { rows: taskRows } = await client.query(
      `SELECT t.id, t.site_id, t.type, t.keyword, t.profile,
              t.rules_version, t.acceptance_criteria, t.state,
              t.draft_id, t.created_at,
              s.domain AS site_domain,
              u.name AS assignee_name, u.email AS assignee_email
       FROM tasks t
       JOIN sites s ON s.id = t.site_id
       LEFT JOIN users u ON u.id = t.assignee
       WHERE t.id = $1`,
      [args.taskId]
    );
    if (taskRows.length === 0) return { error: "task not found" };
    const task = taskRows[0];

    // If a draft already exists, include its current state
    let draft = null;
    if (task.draft_id) {
      const { rows: draftRows } = await client.query(
        `SELECT id, title, slug, state, published_url, type
         FROM pages WHERE id = $1`,
        [task.draft_id]
      );
      if (draftRows.length > 0) draft = draftRows[0];
    }

    // Get the site's keyword map entry for this task's keyword
    let keyword_context = null;
    if (task.keyword) {
      const { rows: kwRows } = await client.query(
        `SELECT keyword, owner_url, page_type, intent, status,
                priority_v, priority_w, priority_c, priority_e
         FROM keyword_map
         WHERE site_id = $1 AND keyword = $2`,
        [task.site_id, task.keyword]
      );
      if (kwRows.length > 0) keyword_context = kwRows[0];
    }

    // Recent gate runs for the draft (if any)
    let gate_history: any[] = [];
    if (task.draft_id) {
      const { rows } = await client.query(
        `SELECT id, outcome, rule_set_version, created_at
         FROM gate_runs
         WHERE page_id = $1
         ORDER BY created_at DESC
         LIMIT 5`,
        [task.draft_id]
      );
      gate_history = rows;
    }

    return {
      task,
      draft,
      keyword_context,
      gate_history,
    };
  });
}
