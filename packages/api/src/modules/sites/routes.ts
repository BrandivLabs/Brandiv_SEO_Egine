import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { withTenant } from "../../db.js";
import { AppError } from "../../middleware/errors.js";
import { encrypt } from "../../crypto.js";

export const sitesRouter = Router();
sitesRouter.use(authenticate);

const CONNECTOR_KINDS = [
  "wordpress", "shopify", "wix", "webflow", "git", "webhook", "readonly",
] as const;

const createSchema = z.object({
  clientId: z.string().uuid(),
  domain: z.string().min(1),
  connectorKind: z.enum(CONNECTOR_KINDS),
  preset: z.string().nullable().optional(),
  ymyl: z.boolean().optional(),
  ruleSetId: z.string().uuid().optional(),
});

const updateSchema = z.object({
  domain: z.string().min(1).optional(),
  connectorKind: z.enum(CONNECTOR_KINDS).optional(),
  preset: z.string().nullable().optional(),
  ymyl: z.boolean().optional(),
  ruleSetId: z.string().uuid().nullable().optional(),
  cadenceCap: z.number().int().positive().nullable().optional(),
  autonomyState: z.enum(["manual", "assisted", "scheduled"]).optional(),
});

const connectSchema = z.object({
  secret: z.string().min(1),
});

const SAFE_COLUMNS =
  "id, workspace_id, client_id, domain, connector_kind, preset, ymyl, rule_set_id, rule_set_version, cadence_cap, autonomy_state, created_at";

sitesRouter.get("/", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(`SELECT ${SAFE_COLUMNS} FROM sites ORDER BY created_at DESC`)
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

sitesRouter.get("/:id", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(`SELECT ${SAFE_COLUMNS} FROM sites WHERE id = $1`, [
          req.params.id,
        ])
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "site not found", code: "NOT_FOUND" });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

sitesRouter.post("/", async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      async (client) => {
        const result = await client.query(
          `INSERT INTO sites (workspace_id, client_id, domain, connector_kind, preset, ymyl, rule_set_id)
           VALUES (app_workspace_id(), $1, $2, $3, $4, $5, $6)
           RETURNING ${SAFE_COLUMNS}`,
          [
            body.clientId,
            body.domain,
            body.connectorKind,
            body.preset ?? null,
            body.ymyl ?? false,
            body.ruleSetId ?? null,
          ]
        );

        // Auto-grant access to the creating user
        await client.query(
          `INSERT INTO user_site_access (workspace_id, user_id, site_id, role, can_publish)
           VALUES (app_workspace_id(), $1, $2, 'owner', true)
           ON CONFLICT (user_id, site_id) DO NOTHING`,
          [req.auth!.userId, result.rows[0].id]
        );

        return result;
      }
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

sitesRouter.patch("/:id", async (req, res, next) => {
  try {
    const body = updateSchema.parse(req.body);
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    const fieldMap: Record<string, string> = {
      domain: "domain",
      connectorKind: "connector_kind",
      preset: "preset",
      ymyl: "ymyl",
      ruleSetId: "rule_set_id",
      cadenceCap: "cadence_cap",
      autonomyState: "autonomy_state",
    };

    for (const [key, col] of Object.entries(fieldMap)) {
      const val = (body as any)[key];
      if (val !== undefined) {
        sets.push(`${col} = $${idx++}`);
        vals.push(val);
      }
    }

    if (sets.length === 0) {
      res.status(400).json({ error: "no fields to update", code: "VALIDATION_ERROR" });
      return;
    }

    vals.push(req.params.id);
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `UPDATE sites SET ${sets.join(", ")} WHERE id = $${idx}
           RETURNING ${SAFE_COLUMNS}`,
          vals
        )
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "site not found", code: "NOT_FOUND" });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

sitesRouter.post("/:id/connect", async (req, res, next) => {
  try {
    const { secret } = connectSchema.parse(req.body);

    // Check can_publish before allowing secret write
    const accessCheck = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `SELECT can_publish FROM user_site_access
           WHERE user_id = $1 AND site_id = $2`,
          [req.auth!.userId, req.params.id]
        )
    );

    if (accessCheck.rows.length === 0) {
      throw new AppError(403, "FORBIDDEN", "no access to this site");
    }

    if (!["owner", "admin"].includes(req.auth!.role) && !accessCheck.rows[0].can_publish) {
      throw new AppError(403, "FORBIDDEN", "insufficient permissions to connect site");
    }

    const encrypted = encrypt(secret);

    const { rowCount } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query("UPDATE sites SET secret_enc = $1 WHERE id = $2", [
          encrypted,
          req.params.id,
        ])
    );

    if (rowCount === 0) {
      res.status(404).json({ error: "site not found", code: "NOT_FOUND" });
      return;
    }

    res.json({ connected: true });
  } catch (err) {
    next(err);
  }
});

sitesRouter.get("/:id/pages", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `SELECT id, title, slug, state, created_at
           FROM pages WHERE site_id = $1
           ORDER BY created_at DESC`,
          [req.params.id]
        )
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

sitesRouter.delete("/:id", async (req, res, next) => {
  try {
    if (!["owner", "admin"].includes(req.auth!.role)) {
      throw new AppError(403, "FORBIDDEN", "only owner/admin can delete sites");
    }
    const { rowCount } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query("DELETE FROM sites WHERE id = $1", [req.params.id])
    );
    if (rowCount === 0) {
      res.status(404).json({ error: "site not found", code: "NOT_FOUND" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
