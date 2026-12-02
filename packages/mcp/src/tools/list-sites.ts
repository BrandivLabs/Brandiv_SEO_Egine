import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const listSitesSchema = {};

export async function listSites(ctx: TenantContext) {
  const { rows } = await withTenant(ctx, (client) =>
    client.query(
      `SELECT s.id, s.domain, s.connector_kind, s.ymyl, s.autonomy_state,
              s.rule_set_version, c.name AS client_name
       FROM sites s
       JOIN clients c ON c.id = s.client_id
       ORDER BY s.created_at DESC`
    )
  );
  return { sites: rows };
}

export const getSiteSchema = {
  siteId: z.string().uuid().describe("The site ID"),
};

export async function getSite(ctx: TenantContext, args: { siteId: string }) {
  const { rows } = await withTenant(ctx, (client) =>
    client.query(
      `SELECT s.id, s.domain, s.connector_kind, s.preset, s.ymyl,
              s.rule_set_version, s.rule_set_id, s.cadence_cap,
              s.autonomy_state, s.created_at,
              c.name AS client_name
       FROM sites s
       JOIN clients c ON c.id = s.client_id
       WHERE s.id = $1`,
      [args.siteId]
    )
  );
  if (rows.length === 0) return { error: "site not found" };
  return rows[0];
}
