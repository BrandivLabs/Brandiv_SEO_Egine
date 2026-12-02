import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

export const publishToWordpressSchema = {
  pageId: z.string().uuid().describe("The page/draft ID to publish as a WP draft"),
};

export async function publishToWordpress(
  ctx: TenantContext,
  args: { pageId: string }
) {
  return withTenant(ctx, async (client) => {
    // Fetch page + site (with encrypted secret)
    const { rows: pages } = await client.query(
      `SELECT p.id, p.title, p.slug, p.body, p.state, p.site_id,
              s.domain, s.connector_kind, s.secret_enc
       FROM pages p
       JOIN sites s ON s.id = p.site_id
       WHERE p.id = $1`,
      [args.pageId]
    );

    if (pages.length === 0) return { error: "page not found" };
    const page = pages[0];

    if (page.connector_kind !== "wordpress") {
      return { error: `site connector is '${page.connector_kind}', not wordpress` };
    }

    // Enforce: must have passed the gate
    const { rows: gateRuns } = await client.query(
      `SELECT outcome FROM gate_runs
       WHERE page_id = $1
       ORDER BY created_at DESC LIMIT 1`,
      [args.pageId]
    );

    if (gateRuns.length === 0) {
      return { error: "no gate run found — run_seo_check first" };
    }
    if (gateRuns[0].outcome === "FIX") {
      return { error: "latest gate result is FIX — fix issues before publishing" };
    }

    // Enforce: user must have can_publish on this site
    const { rows: access } = await client.query(
      `SELECT can_publish FROM user_site_access
       WHERE user_id = $1 AND site_id = $2`,
      [ctx.userId, page.site_id]
    );

    // Owner/admin bypass checked via role
    const { rows: userRows } = await client.query(
      "SELECT role FROM users WHERE id = $1",
      [ctx.userId]
    );
    const isPrivileged = userRows.length > 0 && ["owner", "admin"].includes(userRows[0].role);

    if (!isPrivileged && (access.length === 0 || !access[0].can_publish)) {
      return { error: "you do not have publish permission on this site" };
    }

    if (!page.secret_enc) {
      return { error: "site has no WordPress credentials — connect the site first" };
    }

    // Decrypt the WP credentials in app (never through SQL)
    // For the walking skeleton, we import crypto from the api package pattern
    // In production this would use the same KMS envelope decryption
    let wpAuth: string;
    try {
      const { createDecipheriv } = await import("node:crypto");
      const key = process.env.SECRETS_ENCRYPTION_KEY ?? "dev-only-key-change-me";
      const { scryptSync } = await import("node:crypto");
      const derivedKey = scryptSync(key, "brandiv-salt", 32);
      const data = page.secret_enc as Buffer;
      const iv = data.subarray(0, 16);
      const tag = data.subarray(16, 32);
      const ciphertext = data.subarray(32);
      const decipher = createDecipheriv("aes-256-gcm", derivedKey, iv);
      decipher.setAuthTag(tag);
      wpAuth = decipher.update(ciphertext).toString("utf8") + decipher.final("utf8");
    } catch {
      return { error: "failed to decrypt site credentials" };
    }

    // Call WordPress REST API — always create a DRAFT, never published
    const wpUrl = `https://${page.domain}/wp-json/wp/v2/posts`;
    const wpBody = {
      title: page.title,
      slug: page.slug,
      content: page.body,
      status: "draft",
    };

    try {
      const response = await fetch(wpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${Buffer.from(wpAuth).toString("base64")}`,
        },
        body: JSON.stringify(wpBody),
      });

      if (!response.ok) {
        const text = await response.text();
        return { error: `WordPress API error ${response.status}: ${text.slice(0, 200)}` };
      }

      const wpPost = (await response.json()) as { id: number; link: string };

      // Update page with remote ID and state
      await client.query(
        `UPDATE pages SET remote_id = $1, published_url = $2, state = 'scheduled'
         WHERE id = $3`,
        [String(wpPost.id), wpPost.link, args.pageId]
      );

      // Audit
      await client.query(
        `INSERT INTO audit_log (workspace_id, actor, action, object)
         VALUES (app_workspace_id(), $1, 'publish_to_wordpress', $2)`,
        [ctx.userId, args.pageId]
      );

      return {
        success: true,
        wpPostId: wpPost.id,
        wpUrl: wpPost.link,
        status: "draft",
        message: "Article created as a WordPress DRAFT. A human must review and publish.",
      };
    } catch (err: any) {
      return { error: `WordPress connection failed: ${err.message}` };
    }
  });
}
