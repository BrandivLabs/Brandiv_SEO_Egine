import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const createDraftSchema = {
  siteId: z.string().uuid().describe("The site this draft belongs to"),
  title: z.string().min(1).describe("Article title"),
  slug: z.string().min(1).describe("URL slug"),
  body: z.string().min(1).describe("Article body (HTML or markdown)"),
  taskId: z.string().uuid().optional().describe("Optional linked task ID"),
  metaDescription: z.string().optional().describe("Meta description"),
};

export async function createDraft(
  ctx: TenantContext,
  args: {
    siteId: string;
    title: string;
    slug: string;
    body: string;
    taskId?: string;
    metaDescription?: string;
  }
) {
  const result = await withTenant(ctx, async (client) => {
    const { rows } = await client.query(
      `INSERT INTO pages (workspace_id, site_id, task_id, type, state, title, slug, body, author_id)
       VALUES (app_workspace_id(), $1, $2, 'article', 'drafted', $3, $4, $5, $6)
       RETURNING id, state, title, slug, created_at`,
      [args.siteId, args.taskId ?? null, args.title, args.slug, args.body, ctx.userId]
    );

    // If linked to a task, update task state
    if (args.taskId) {
      await client.query(
        "UPDATE tasks SET draft_id = $1, state = 'in_progress' WHERE id = $2",
        [rows[0].id, args.taskId]
      );
    }

    // Log the action
    await client.query(
      `INSERT INTO audit_log (workspace_id, actor, action, object)
       VALUES (app_workspace_id(), $1, 'create_draft', $2)`,
      [ctx.userId, rows[0].id]
    );

    return rows[0];
  });

  return { draft: result };
}
