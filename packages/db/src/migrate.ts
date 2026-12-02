import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://brandiv:brandiv@localhost:5432/brandiv_seo";

async function migrate() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  await client.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  const migrationsDir = join(import.meta.dirname, "..", "migrations");
  const files = (await readdir(migrationsDir))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const { rows: applied } = await client.query<{ name: string }>(
    "SELECT name FROM _migrations ORDER BY name"
  );
  const appliedSet = new Set(applied.map((r) => r.name));

  let count = 0;
  for (const file of files) {
    if (appliedSet.has(file)) continue;
    const sql = await readFile(join(migrationsDir, file), "utf-8");
    console.log(`applying ${file}...`);
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO _migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      count++;
    } catch (err) {
      await client.query("ROLLBACK");
      console.error(`FAILED on ${file}:`, err);
      process.exit(1);
    }
  }

  console.log(count === 0 ? "nothing to apply" : `applied ${count} migrations`);
  await client.end();
}

migrate();
