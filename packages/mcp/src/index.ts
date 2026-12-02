import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import type { TenantContext } from "./db.js";
import { listSites, getSite } from "./tools/list-sites.js";
import { getRules } from "./tools/get-rules.js";
import { createDraft, createDraftSchema } from "./tools/create-draft.js";
import { runSeoCheck, runSeoCheckSchema } from "./tools/run-seo-check.js";
import { publishToWordpress, publishToWordpressSchema } from "./tools/publish-to-wordpress.js";

// Walking skeleton: single-tenant context from env.
// Phase 2 replaces this with per-user OAuth 2.1.
const ctx: TenantContext = {
  workspaceId: process.env.WORKSPACE_ID ?? "a0000000-0000-0000-0000-000000000001",
  userId: process.env.USER_ID ?? "b0000000-0000-0000-0000-000000000001",
};

const server = new McpServer({
  name: "brandiv-seo-engine",
  version: "0.1.0",
});

// --- list_sites ---
server.tool(
  "list_sites",
  "List all sites you have access to, with domain, connector type, and client name.",
  {},
  async () => {
    const result = await listSites(ctx);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- get_site ---
server.tool(
  "get_site",
  "Get detailed info about a specific site.",
  { siteId: z.string().uuid().describe("The site ID") },
  async (args) => {
    const result = await getSite(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- get_rules ---
server.tool(
  "get_rules",
  "Get the SEO rules for a site — the full checklist and rule library as markdown.",
  { siteId: z.string().uuid().describe("The site ID to get rules for") },
  async (args) => {
    const result = await getRules(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- create_draft ---
server.tool(
  "create_draft",
  "Save an article draft into the CRM. Returns the draft ID.",
  {
    siteId: createDraftSchema.siteId,
    title: createDraftSchema.title,
    slug: createDraftSchema.slug,
    body: createDraftSchema.body,
    taskId: createDraftSchema.taskId,
    metaDescription: createDraftSchema.metaDescription,
  },
  async (args) => {
    const result = await createDraft(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- run_seo_check ---
server.tool(
  "run_seo_check",
  "Run the SEO quality gate on a draft. Returns PASS, FIX, or CONDITIONAL with findings.",
  {
    pageId: runSeoCheckSchema.pageId,
    keyword: runSeoCheckSchema.keyword,
  },
  async (args) => {
    const result = await runSeoCheck(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- publish_to_wordpress ---
server.tool(
  "publish_to_wordpress",
  "Publish a checked draft to WordPress as a DRAFT (never live). A human reviews and publishes.",
  {
    pageId: publishToWordpressSchema.pageId,
  },
  async (args) => {
    const result = await publishToWordpress(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Start ---
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("brandiv-seo-engine MCP server running on stdio");
}

main().catch((err) => {
  console.error("fatal:", err);
  process.exit(1);
});
