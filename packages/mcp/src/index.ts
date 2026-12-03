import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import type { TenantContext } from "./db.js";
import { listSites, getSite } from "./tools/list-sites.js";
import { getRules } from "./tools/get-rules.js";
import { getSiteContext, getSiteContextSchema } from "./tools/get-site-context.js";
import { getGscData, getGscDataSchema } from "./tools/get-gsc-data.js";
import { getTask, getTaskSchema } from "./tools/get-task.js";
import { createDraft, createDraftSchema } from "./tools/create-draft.js";
import { runSeoCheck, runSeoCheckSchema } from "./tools/run-seo-check.js";
import { publishToWordpress, publishToWordpressSchema } from "./tools/publish-to-wordpress.js";
import { logWork, logWorkSchema } from "./tools/log-work.js";
import { verifyPublish, verifyPublishSchema } from "./tools/verify-publish.js";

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

// --- get_site_context ---
server.tool(
  "get_site_context",
  "Get full context for a site: keyword map, existing pages for internal linking, active tasks, and voice profile.",
  { siteId: getSiteContextSchema.siteId },
  async (args) => {
    const result = await getSiteContext(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- get_gsc_data ---
server.tool(
  "get_gsc_data",
  "Get Google Search Console performance data for a site (keyword rankings, coverage).",
  {
    siteId: getGscDataSchema.siteId,
    keyword: getGscDataSchema.keyword,
    days: getGscDataSchema.days,
  },
  async (args) => {
    const result = await getGscData(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- get_task ---
server.tool(
  "get_task",
  "Get a task brief with full context: task details, keyword map entry, existing draft state, and gate run history.",
  { taskId: getTaskSchema.taskId },
  async (args) => {
    const result = await getTask(ctx, args);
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

// --- log_work ---
server.tool(
  "log_work",
  "Log a work activity to the audit trail. Use after completing any significant action.",
  {
    action: logWorkSchema.action,
    object: logWorkSchema.object,
    ruleVersion: logWorkSchema.ruleVersion,
    detail: logWorkSchema.detail,
  },
  async (args) => {
    const result = await logWork(ctx, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- verify_publish ---
server.tool(
  "verify_publish",
  "Post-publish verification: fetches the live page, re-runs SEO checks, rolls back to drafted if failed.",
  { pageId: verifyPublishSchema.pageId },
  async (args) => {
    const result = await verifyPublish(ctx, args);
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
