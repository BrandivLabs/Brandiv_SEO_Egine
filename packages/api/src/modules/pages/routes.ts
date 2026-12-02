import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { withTenant } from "../../db.js";
import { AppError } from "../../middleware/errors.js";

export const pagesRouter = Router();
pagesRouter.use(authenticate);

pagesRouter.get("/pending", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `SELECT p.id, p.title, p.slug, p.state, p.created_at,
                  s.domain AS site_domain, s.id AS site_id,
                  (SELECT outcome FROM gate_runs g WHERE g.page_id = p.id ORDER BY g.created_at DESC LIMIT 1) AS outcome
           FROM pages p
           JOIN sites s ON s.id = p.site_id
           WHERE p.state = 'awaiting_approval'
           ORDER BY p.created_at DESC`
        )
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

pagesRouter.post("/:id/approve", async (req, res, next) => {
  try {
    const result = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      async (client) => {
        const { rows } = await client.query(
          "SELECT id, state, site_id FROM pages WHERE id = $1",
          [req.params.id]
        );
        if (rows.length === 0) throw new AppError(404, "NOT_FOUND", "page not found");
        if (rows[0].state !== "awaiting_approval") {
          throw new AppError(400, "INVALID_STATE", `page is in state '${rows[0].state}', not 'awaiting_approval'`);
        }

        // Check can_publish
        const { rows: access } = await client.query(
          "SELECT can_publish FROM user_site_access WHERE user_id = $1 AND site_id = $2",
          [req.auth!.userId, rows[0].site_id]
        );
        const { rows: userRows } = await client.query(
          "SELECT role FROM users WHERE id = $1",
          [req.auth!.userId]
        );
        const isPrivileged = userRows.length > 0 && ["owner", "admin"].includes(userRows[0].role);
        if (!isPrivileged && (access.length === 0 || !access[0].can_publish)) {
          throw new AppError(403, "FORBIDDEN", "you do not have publish permission");
        }

        await client.query(
          "UPDATE pages SET state = 'scheduled', reviewer_id = $1, updated_at = now() WHERE id = $2",
          [req.auth!.userId, req.params.id]
        );

        await client.query(
          `INSERT INTO audit_log (workspace_id, actor, action, object)
           VALUES (app_workspace_id(), $1, 'approve_page', $2)`,
          [req.auth!.userId, req.params.id]
        );

        return { approved: true };
      }
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

pagesRouter.post("/:id/reject", async (req, res, next) => {
  try {
    const result = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      async (client) => {
        const { rows } = await client.query(
          "SELECT id, state FROM pages WHERE id = $1",
          [req.params.id]
        );
        if (rows.length === 0) throw new AppError(404, "NOT_FOUND", "page not found");
        if (rows[0].state !== "awaiting_approval") {
          throw new AppError(400, "INVALID_STATE", `page is in state '${rows[0].state}', not 'awaiting_approval'`);
        }

        await client.query(
          "UPDATE pages SET state = 'gate_fix', reviewer_id = $1, updated_at = now() WHERE id = $2",
          [req.auth!.userId, req.params.id]
        );

        await client.query(
          `INSERT INTO audit_log (workspace_id, actor, action, object)
           VALUES (app_workspace_id(), $1, 'reject_page', $2)`,
          [req.auth!.userId, req.params.id]
        );

        return { rejected: true };
      }
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});
