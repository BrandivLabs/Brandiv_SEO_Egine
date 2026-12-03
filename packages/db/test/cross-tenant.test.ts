import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://brandiv:brandiv@localhost:5432/brandiv_seo";

let client: pg.Client;

before(async () => {
  client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  // Create two workspaces
  await client.query(`
    INSERT INTO workspaces (id, name) VALUES
      ('11111111-1111-1111-1111-111111111111', 'Workspace A'),
      ('22222222-2222-2222-2222-222222222222', 'Workspace B')
    ON CONFLICT (id) DO NOTHING
  `);

  // Create users in each workspace
  await client.query(`
    INSERT INTO users (id, workspace_id, email, name, password_hash, role) VALUES
      ('aaaa0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'user-a@test.local', 'User A', '$2b$10$X', 'owner'),
      ('bbbb0000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'user-b@test.local', 'User B', '$2b$10$X', 'owner')
    ON CONFLICT (id) DO NOTHING
  `);

  // Create a client + site in workspace A
  await client.query(`
    INSERT INTO clients (id, workspace_id, name) VALUES
      ('cccc0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Client A')
    ON CONFLICT (id) DO NOTHING
  `);

  await client.query(`
    INSERT INTO sites (id, workspace_id, client_id, domain) VALUES
      ('dddd0000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'cccc0000-0000-0000-0000-000000000001', 'site-a.example.com')
    ON CONFLICT (id) DO NOTHING
  `);

  // Grant user A access to site A
  await client.query(`
    INSERT INTO user_site_access (workspace_id, user_id, site_id, role, can_publish) VALUES
      ('11111111-1111-1111-1111-111111111111', 'aaaa0000-0000-0000-0000-000000000001', 'dddd0000-0000-0000-0000-000000000001', 'owner', true)
    ON CONFLICT (user_id, site_id) DO NOTHING
  `);
});

after(async () => {
  // Clean up test data (bypass RLS using owner connection)
  await client.query("DELETE FROM user_site_access WHERE workspace_id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')");
  await client.query("DELETE FROM sites WHERE workspace_id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')");
  await client.query("DELETE FROM clients WHERE workspace_id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')");
  await client.query("DELETE FROM users WHERE workspace_id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')");
  await client.query("DELETE FROM workspaces WHERE id IN ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')");
  await client.end();
});

describe("cross-tenant isolation", () => {
  it("workspace B cannot read workspace A sites", async () => {
    await client.query("BEGIN");
    await client.query("SET LOCAL app.workspace_id = '22222222-2222-2222-2222-222222222222'");
    await client.query("SET LOCAL app.user_id = 'bbbb0000-0000-0000-0000-000000000001'");

    const { rows } = await client.query("SELECT * FROM sites");
    assert.equal(rows.length, 0, "workspace B should see zero sites from workspace A");

    await client.query("ROLLBACK");
  });

  it("workspace B cannot insert into workspace A", async () => {
    await client.query("BEGIN");
    await client.query("SET LOCAL app.workspace_id = '22222222-2222-2222-2222-222222222222'");
    await client.query("SET LOCAL app.user_id = 'bbbb0000-0000-0000-0000-000000000001'");

    await assert.rejects(
      async () => {
        await client.query(
          "INSERT INTO clients (workspace_id, name) VALUES ('11111111-1111-1111-1111-111111111111', 'Injected')"
        );
      },
      (err: any) => {
        // RLS WITH CHECK should reject this
        return err.message.includes("violates row-level security policy");
      },
      "should reject cross-workspace insert"
    );

    await client.query("ROLLBACK");
  });

  it("workspace A user can read their own site", async () => {
    await client.query("BEGIN");
    await client.query("SET LOCAL app.workspace_id = '11111111-1111-1111-1111-111111111111'");
    await client.query("SET LOCAL app.user_id = 'aaaa0000-0000-0000-0000-000000000001'");

    const { rows } = await client.query("SELECT * FROM sites");
    assert.equal(rows.length, 1, "workspace A user should see their site");
    assert.equal(rows[0].domain, "site-a.example.com");

    await client.query("ROLLBACK");
  });

  it("null workspace_id denies all reads", async () => {
    await client.query("BEGIN");
    // Do NOT set app.workspace_id — it defaults to null

    const { rows } = await client.query("SELECT * FROM sites");
    assert.equal(rows.length, 0, "null workspace should see nothing");

    await client.query("ROLLBACK");
  });

  it("audit_log rejects updates", async () => {
    await client.query("BEGIN");
    await client.query("SET LOCAL app.workspace_id = '11111111-1111-1111-1111-111111111111'");
    await client.query("SET LOCAL app.user_id = 'aaaa0000-0000-0000-0000-000000000001'");

    // Insert an audit entry
    await client.query(
      "INSERT INTO audit_log (workspace_id, actor, action, object) VALUES (app_workspace_id(), $1, 'test', 'test')",
      ["aaaa0000-0000-0000-0000-000000000001"]
    );

    // Attempt update — should fail (no UPDATE policy)
    const { rows: logs } = await client.query("SELECT id FROM audit_log WHERE action = 'test' LIMIT 1");
    if (logs.length > 0) {
      await assert.rejects(
        async () => {
          await client.query("UPDATE audit_log SET action = 'tampered' WHERE id = $1", [logs[0].id]);
        },
        (err: any) => err.message.includes("violates row-level security policy"),
        "audit_log should reject updates"
      );
    }

    await client.query("ROLLBACK");
  });
});
