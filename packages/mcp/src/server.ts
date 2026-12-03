import { randomUUID } from "node:crypto";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import type { TenantContext } from "./db.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { RequestHandler } from "express";
import { oauthProvider, handleAuthCallback } from "./auth/provider.js";
import { checkRateLimit } from "./rate-limit.js";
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

const PORT = parseInt(process.env.MCP_PORT ?? "3002", 10);
const BASE_URL = process.env.MCP_BASE_URL ?? `http://localhost:${PORT}`;

// --- Build MCP server for a given tenant context ---
function createMcpServer(ctx: TenantContext): McpServer {
  const server = new McpServer({
    name: "brandiv-seo-engine",
    version: "0.1.0",
  });

  server.tool(
    "list_sites",
    "List all sites you have access to, with domain, connector type, and client name.",
    {},
    async () => {
      const result = await listSites(ctx);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_site",
    "Get detailed info about a specific site.",
    { siteId: z.string().uuid().describe("The site ID") },
    async (args) => {
      const result = await getSite(ctx, args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_rules",
    "Get the SEO rules for a site — the full checklist and rule library as markdown.",
    { siteId: z.string().uuid().describe("The site ID to get rules for") },
    async (args) => {
      const result = await getRules(ctx, args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_site_context",
    "Get full context for a site: keyword map, existing pages for internal linking, active tasks, and voice profile.",
    { siteId: getSiteContextSchema.siteId },
    async (args) => {
      const result = await getSiteContext(ctx, args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "get_gsc_data",
    "Get Google Search Console performance data for a site (keyword rankings, coverage). Note: live GSC ingest is planned for Phase 5; currently returns keyword map data.",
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

  server.tool(
    "get_task",
    "Get a task brief with full context: task details, keyword map entry, existing draft state, and gate run history.",
    { taskId: getTaskSchema.taskId },
    async (args) => {
      const result = await getTask(ctx, args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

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

  server.tool(
    "verify_publish",
    "Post-publish verification: fetches the live page, re-runs SEO checks, rolls back to drafted if failed.",
    { pageId: verifyPublishSchema.pageId },
    async (args) => {
      const result = await verifyPublish(ctx, args);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    }
  );

  return server;
}

// --- Extract tenant context from auth info ---
function ctxFromAuth(auth: AuthInfo): TenantContext {
  const extra = auth.extra as { userId: string; workspaceId: string } | undefined;
  if (!extra?.userId || !extra?.workspaceId) {
    throw new Error("Token missing user context");
  }
  return { userId: extra.userId, workspaceId: extra.workspaceId };
}

// --- Express app ---
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// OAuth routes (no auth required)
const issuerUrl = new URL(BASE_URL);
app.use(
  mcpAuthRouter({
    provider: oauthProvider,
    issuerUrl,
    baseUrl: issuerUrl,
    scopesSupported: ["mcp:tools"],
  }) as unknown as RequestHandler
);

// OAuth callback — login form submission
app.post("/auth/callback", async (req, res) => {
  const { pending_id, email, password } = req.body;
  const result = await handleAuthCallback(pending_id, email, password);
  if ("error" in result) {
    res.setHeader("Content-Type", "text/html");
    res.end(`<!DOCTYPE html>
<html><head><title>Error</title>
<style>body{font-family:system-ui;background:#0f172a;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;}
.card{background:#1e293b;padding:2rem;border-radius:12px;max-width:400px;text-align:center;}
.error{color:#f87171;margin-bottom:1rem;}a{color:#3b82f6;}</style></head>
<body><div class="card"><p class="error">${result.error}</p><a href="javascript:history.back()">Try again</a></div></body></html>`);
    return;
  }
  res.redirect(result.redirectUri);
});

// Bearer auth middleware for MCP endpoints
// Cast needed: the SDK's express types differ from the root's
const bearerAuth = requireBearerAuth({ verifier: oauthProvider }) as unknown as RequestHandler;

// --- Session management ---
interface SessionEntry {
  transport: StreamableHTTPServerTransport | SSEServerTransport;
  ctx: TenantContext;
  open: number;
  lastActive: number;
}

const MAX_SESSIONS = 200;
const IDLE_MS = 30 * 60_000;
const sessions = new Map<string, SessionEntry>();

const trackResponse = (session: SessionEntry, res: express.Response) => {
  if (!(res as any).socket || (res as any).destroyed) return;
  session.open++;
  res.on("close", () => {
    session.open--;
    session.lastActive = Date.now();
  });
};

setInterval(() => {
  const cutoff = Date.now() - IDLE_MS;
  for (const { transport, open, lastActive } of sessions.values()) {
    if (open === 0 && lastActive < cutoff) {
      transport.close().catch(() => {});
    }
  }
}, 60_000).unref();

// --- Rate limit middleware ---
const rateLimitMiddleware: RequestHandler = (req, res, next) => {
  const auth = (req as any).auth as AuthInfo | undefined;
  const userId = (auth?.extra as any)?.userId;
  if (userId) {
    const { allowed, retryAfterMs } = checkRateLimit(userId);
    if (!allowed) {
      res.setHeader("Retry-After", Math.ceil((retryAfterMs ?? 1000) / 1000).toString());
      res.status(429).json({ jsonrpc: "2.0", error: { code: -32000, message: "Rate limit exceeded" }, id: null });
      return;
    }
  }
  next();
};

// --- Streamable HTTP transport at /mcp ---
app.all("/mcp", bearerAuth, rateLimitMiddleware, async (req, res) => {
  try {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    const session = sessionId ? sessions.get(sessionId) : undefined;
    let transport: StreamableHTTPServerTransport;

    if (session && session.transport instanceof StreamableHTTPServerTransport) {
      transport = session.transport;
      trackResponse(session, res);
    } else if (!sessionId && req.method === "POST" && isInitializeRequest(req.body)) {
      if (sessions.size >= MAX_SESSIONS) {
        res.status(503).json({ jsonrpc: "2.0", error: { code: -32000, message: "Too many sessions" }, id: null });
        return;
      }
      const ctx = ctxFromAuth((req as any).auth!);
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (sid) => {
          sessions.set(sid, { transport, ctx, open: 0, lastActive: Date.now() });
        },
      });
      transport.onclose = () => {
        const sid = transport.sessionId;
        if (sid) sessions.delete(sid);
      };
      const server = createMcpServer(ctx);
      await server.connect(transport);
    } else if (sessionId) {
      res.status(404).json({ jsonrpc: "2.0", error: { code: -32001, message: "Session not found" }, id: null });
      return;
    } else {
      res.status(400).json({ jsonrpc: "2.0", error: { code: -32000, message: "Bad request" }, id: null });
      return;
    }

    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP request error:", err);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
    }
  }
});

// --- Deprecated SSE transport at /sse + /messages ---
app.get("/sse", bearerAuth, rateLimitMiddleware, async (req, res) => {
  if (sessions.size >= MAX_SESSIONS) {
    res.status(503).send("Too many sessions");
    return;
  }
  const ctx = ctxFromAuth((req as any).auth!);
  const transport = new SSEServerTransport("/messages", res);
  const session: SessionEntry = { transport, ctx, open: 0, lastActive: Date.now() };
  sessions.set(transport.sessionId, session);
  trackResponse(session, res);
  transport.onclose = () => sessions.delete(transport.sessionId);
  const server = createMcpServer(ctx);
  await server.connect(transport);
});

app.post("/messages", bearerAuth, async (req, res) => {
  const sessionId = req.query.sessionId as string;
  const existing = sessions.get(sessionId);
  if (!existing || !(existing.transport instanceof SSEServerTransport)) {
    res.status(400).json({ jsonrpc: "2.0", error: { code: -32000, message: "Invalid session" }, id: null });
    return;
  }
  await existing.transport.handlePostMessage(req, res, req.body);
});

// --- Health check ---
app.get("/health", (_req, res) => {
  res.json({ status: "ok", sessions: sessions.size });
});

// --- Start ---
app.listen(PORT, () => {
  console.log(`Brandiv MCP server (HTTP + OAuth) listening on ${BASE_URL}`);
  console.log(`  Streamable HTTP: ${BASE_URL}/mcp`);
  console.log(`  SSE (legacy):    ${BASE_URL}/sse`);
  console.log(`  OAuth metadata:  ${BASE_URL}/.well-known/oauth-authorization-server`);
});
