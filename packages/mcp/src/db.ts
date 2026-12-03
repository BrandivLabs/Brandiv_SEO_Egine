import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://brandiv_api:brandiv_api@localhost:5432/brandiv_seo";

export const pool = new pg.Pool({ connectionString: DATABASE_URL });

export interface TenantContext {
  workspaceId: string;
  userId: string;
}

export async function withTenant<T>(
  ctx: TenantContext,
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.workspace_id', $1, true)", [ctx.workspaceId]);
    await client.query("SELECT set_config('app.user_id', $1, true)", [ctx.userId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
