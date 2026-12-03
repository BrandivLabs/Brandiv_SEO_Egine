import { z } from "zod";
import { createHash } from "node:crypto";
import { withTenant, type TenantContext } from "../db.js";

export const logWorkSchema = {
  action: z.string().min(1).describe("What was done, e.g. 'drafted article', 'ran seo check', 'published to WP'"),
  object: z.string().optional().describe("The object ID (page, task, site) this action relates to"),
  ruleVersion: z.string().optional().describe("Rule set version if applicable"),
  detail: z.record(z.unknown()).optional().describe("Additional structured details (JSON object)"),
};

function computeHash(prevHash: string | null, action: string, object: string | null, actor: string, at: string): string {
  const payload = `${prevHash ?? "GENESIS"}|${action}|${object ?? ""}|${actor}|${at}`;
  return createHash("sha256").update(payload).digest("hex");
}

export async function logWork(
  ctx: TenantContext,
  args: { action: string; object?: string; ruleVersion?: string; detail?: Record<string, unknown> }
) {
  return withTenant(ctx, async (client) => {
    // Get the last audit log entry's hash for chaining
    const { rows: lastRows } = await client.query(
      `SELECT row_hash FROM audit_log
       WHERE workspace_id = app_workspace_id()
       ORDER BY id DESC LIMIT 1`
    );
    const prevHash = lastRows.length > 0 ? lastRows[0].row_hash : null;

    const now = new Date().toISOString();
    const rowHash = computeHash(prevHash, args.action, args.object ?? null, ctx.userId, now);

    await client.query(
      `INSERT INTO audit_log (workspace_id, actor, action, object, rule_version, detail, prev_hash, row_hash, at)
       VALUES (app_workspace_id(), $1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        ctx.userId,
        args.action,
        args.object ?? null,
        args.ruleVersion ?? null,
        args.detail ? JSON.stringify(args.detail) : null,
        prevHash,
        rowHash,
        now,
      ]
    );

    return {
      logged: true,
      action: args.action,
      hash: rowHash,
      chained: !!prevHash,
    };
  });
}
