import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { withTenant, type TenantContext } from "../db.js";

const RULES_DIR =
  process.env.RULES_DIR ?? join(import.meta.dirname, "..", "..", "..", "..", "..", "rules");

export const getRulesSchema = {
  siteId: z.string().uuid().describe("The site ID to get rules for"),
};

export async function getRules(ctx: TenantContext, args: { siteId: string }) {
  // Look up the site's rule set version
  const { rows } = await withTenant(ctx, (client) =>
    client.query(
      "SELECT rule_set_version FROM sites WHERE id = $1",
      [args.siteId]
    )
  );

  if (rows.length === 0) return { error: "site not found" };

  const version = rows[0].rule_set_version;

  // Read all rule files from disk
  const files = (await readdir(RULES_DIR))
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .sort();

  const rules: { file: string; content: string }[] = [];
  for (const file of files) {
    const content = await readFile(join(RULES_DIR, file), "utf-8");
    rules.push({ file, content });
  }

  return {
    ruleSetVersion: version,
    ruleCount: rules.length,
    rules,
  };
}
