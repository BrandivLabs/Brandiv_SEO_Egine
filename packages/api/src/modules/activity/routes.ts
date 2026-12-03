import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { withTenant } from "../../db.js";

export const activityRouter = Router();
activityRouter.use(authenticate);

activityRouter.get("/", async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
    const offset = parseInt(req.query.offset as string) || 0;
    const siteId = req.query.siteId as string | undefined;

    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) => {
        const params: any[] = [limit, offset];
        let siteFilter = "";
        if (siteId) {
          params.push(siteId);
          siteFilter = `AND a.object IN (
            SELECT p.id::text FROM pages p WHERE p.site_id = $${params.length}
            UNION SELECT $${params.length}::text
          )`;
        }

        return client.query(
          `SELECT a.id, a.action, a.object, a.rule_version, a.detail, a.at,
                  u.name AS actor_name, u.email AS actor_email
           FROM audit_log a
           LEFT JOIN users u ON u.id = a.actor
           WHERE a.workspace_id = app_workspace_id()
           ${siteFilter}
           ORDER BY a.at DESC
           LIMIT $1 OFFSET $2`,
          params
        );
      }
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

activityRouter.get("/verify", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `SELECT id, action, object, row_hash, prev_hash, at
           FROM audit_log
           WHERE workspace_id = app_workspace_id()
             AND row_hash IS NOT NULL
           ORDER BY id ASC
           LIMIT 1000`
        )
    );

    let valid = true;
    let brokenAt: number | null = null;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i].prev_hash !== rows[i - 1].row_hash) {
        valid = false;
        brokenAt = rows[i].id;
        break;
      }
    }

    res.json({
      total: rows.length,
      chain_valid: valid,
      broken_at_id: brokenAt,
    });
  } catch (err) {
    next(err);
  }
});
