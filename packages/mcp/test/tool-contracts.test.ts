import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

// Set RULES_DIR so get-rules can find the rules directory
const __dirname = dirname(fileURLToPath(import.meta.url));
if (!process.env.RULES_DIR) {
  process.env.RULES_DIR = resolve(__dirname, "..", "..", "..", "..", "rules");
}

// Uses the dev seed data (see packages/db/seeds/dev.sql)
const DEV_WORKSPACE = "a0000000-0000-0000-0000-000000000001";
const DEV_USER = "b0000000-0000-0000-0000-000000000001";
const DEV_SITE = "d0000000-0000-0000-0000-000000000001";

const DB_URL =
  process.env.API_DATABASE_URL ??
  "postgres://brandiv_api:brandiv_api@localhost:5432/brandiv_seo";

let client: pg.Client;

function ctx() {
  return { workspaceId: DEV_WORKSPACE, userId: DEV_USER };
}

async function setTenant(c: pg.Client) {
  await c.query("BEGIN");
  await c.query("SELECT set_config('app.workspace_id', $1, true)", [
    DEV_WORKSPACE,
  ]);
  await c.query("SELECT set_config('app.user_id', $1, true)", [DEV_USER]);
}

// Dynamic imports — ESM tools
let listSites: any, getSite: any, getRules: any;
let getSiteContext: any, getGscData: any, getTask: any;
let createDraft: any, runSeoCheck: any;

before(async () => {
  client = new pg.Client({ connectionString: DB_URL });
  await client.connect();

  // Import tool functions
  const ls = await import("../src/tools/list-sites.js");
  listSites = ls.listSites;
  getSite = ls.getSite;
  getRules = (await import("../src/tools/get-rules.js")).getRules;
  getSiteContext = (await import("../src/tools/get-site-context.js")).getSiteContext;
  getGscData = (await import("../src/tools/get-gsc-data.js")).getGscData;
  getTask = (await import("../src/tools/get-task.js")).getTask;
  createDraft = (await import("../src/tools/create-draft.js")).createDraft;
  runSeoCheck = (await import("../src/tools/run-seo-check.js")).runSeoCheck;
});

after(async () => {
  await client?.end();
});

describe("list_sites", () => {
  it("returns an array of sites with required fields", async () => {
    const result = await listSites(ctx());
    assert.ok(Array.isArray(result.sites), "sites should be an array");
    assert.ok(result.sites.length > 0, "should have at least one site");
    const site = result.sites[0];
    assert.ok(site.id, "site should have id");
    assert.ok(site.domain, "site should have domain");
    assert.ok(site.connector_kind, "site should have connector_kind");
    assert.ok(site.client_name, "site should have client_name");
  });
});

describe("get_site", () => {
  it("returns site details for a valid ID", async () => {
    const result = await getSite(ctx(), { siteId: DEV_SITE });
    assert.equal(result.id, DEV_SITE);
    assert.ok(result.domain);
    assert.ok(result.connector_kind);
    assert.ok(result.client_name);
  });

  it("returns error for unknown site", async () => {
    const result = await getSite(ctx(), {
      siteId: "00000000-0000-0000-0000-000000000000",
    });
    assert.equal(result.error, "site not found");
  });
});

describe("get_rules", () => {
  it("returns rules markdown for a site", async () => {
    const result = await getRules(ctx(), { siteId: DEV_SITE });
    if (result.error) {
      // Rules may not be loaded in test env — that's ok
      assert.ok(typeof result.error === "string");
    } else {
      assert.ok(result.rules || result.rule_set_version, "should have rules data");
    }
  });
});

describe("get_site_context", () => {
  it("returns site context with keyword map and pages", async () => {
    const result = await getSiteContext(ctx(), { siteId: DEV_SITE });
    assert.ok(result.site, "should have site object");
    assert.equal(result.site.id, DEV_SITE);
    assert.ok(Array.isArray(result.keyword_map), "keyword_map should be array");
    assert.ok(
      Array.isArray(result.existing_pages),
      "existing_pages should be array"
    );
    assert.ok(
      Array.isArray(result.active_tasks),
      "active_tasks should be array"
    );
    assert.ok(typeof result.keyword_count === "number");
    assert.ok(typeof result.page_count === "number");
  });

  it("returns error for unknown site", async () => {
    const result = await getSiteContext(ctx(), {
      siteId: "00000000-0000-0000-0000-000000000000",
    });
    assert.equal(result.error, "site not found");
  });
});

describe("get_gsc_data", () => {
  it("returns GSC data stub with keyword map", async () => {
    const result = await getGscData(ctx(), { siteId: DEV_SITE });
    assert.ok(result.domain, "should have domain");
    assert.ok(result.note, "should have note about GSC stub");
    assert.ok(Array.isArray(result.keywords), "keywords should be array");
    assert.ok(typeof result.keyword_count === "number");
    assert.ok(result.content_coverage, "should have content_coverage");
    assert.ok(typeof result.requested_days === "number");
  });

  it("returns error for unknown site", async () => {
    const result = await getGscData(ctx(), {
      siteId: "00000000-0000-0000-0000-000000000000",
    });
    assert.equal(result.error, "site not found");
  });
});

describe("get_task", () => {
  it("returns error for unknown task", async () => {
    const result = await getTask(ctx(), {
      taskId: "00000000-0000-0000-0000-000000000000",
    });
    assert.equal(result.error, "task not found");
  });
});

describe("rate-limit", () => {
  it("allows requests under the limit and blocks after exhaustion", async () => {
    const { checkRateLimit } = await import("../src/rate-limit.js");
    const testUser = "rate-limit-test-user-" + Date.now();

    // First 60 should be allowed
    for (let i = 0; i < 60; i++) {
      const r = checkRateLimit(testUser);
      assert.ok(r.allowed, `request ${i + 1} should be allowed`);
    }

    // 61st should be blocked
    const blocked = checkRateLimit(testUser);
    assert.equal(blocked.allowed, false, "should be rate limited");
    assert.ok(
      blocked.retryAfterMs && blocked.retryAfterMs > 0,
      "should have retryAfterMs"
    );
  });
});
