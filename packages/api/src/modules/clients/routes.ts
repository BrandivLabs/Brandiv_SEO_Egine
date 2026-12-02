import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middleware/auth.js";
import { withTenant } from "../../db.js";

export const clientsRouter = Router();
clientsRouter.use(authenticate);

const createSchema = z.object({
  name: z.string().min(1),
  notes: z.string().nullable().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
});

clientsRouter.get("/", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          "SELECT id, workspace_id, name, notes, created_at FROM clients ORDER BY created_at DESC"
        )
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

clientsRouter.get("/:id", async (req, res, next) => {
  try {
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          "SELECT id, workspace_id, name, notes, created_at FROM clients WHERE id = $1",
          [req.params.id]
        )
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "client not found", code: "NOT_FOUND" });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

clientsRouter.post("/", async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const { rows } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query(
          `INSERT INTO clients (workspace_id, name, notes)
           VALUES (app_workspace_id(), $1, $2)
           RETURNING id, workspace_id, name, notes, created_at`,
          [body.name, body.notes ?? null]
        )
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    next(err);
  }
});

clientsRouter.patch("/:id", async (req, res, next) => {
  try {
    const body = updateSchema.parse(req.body);
    const sets: string[] = [];
    const vals: any[] = [];
    let idx = 1;

    if (body.name !== undefined) {
      sets.push(`name = $${idx++}`);
      vals.push(body.name);
    }
    if (body.notes !== undefined) {
      sets.push(`notes = $${idx++}`);
      vals.push(body.notes);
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
          `UPDATE clients SET ${sets.join(", ")} WHERE id = $${idx}
           RETURNING id, workspace_id, name, notes, created_at`,
          vals
        )
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "client not found", code: "NOT_FOUND" });
      return;
    }
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

clientsRouter.delete("/:id", async (req, res, next) => {
  try {
    const { rowCount } = await withTenant(
      { workspaceId: req.auth!.workspaceId, userId: req.auth!.userId },
      (client) =>
        client.query("DELETE FROM clients WHERE id = $1", [req.params.id])
    );
    if (rowCount === 0) {
      res.status(404).json({ error: "client not found", code: "NOT_FOUND" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
