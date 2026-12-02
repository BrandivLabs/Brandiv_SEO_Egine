import { readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgres://brandiv:brandiv@localhost:5432/brandiv_seo";

async function seed() {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  const sql = await readFile(
    join(import.meta.dirname, "..", "seeds", "dev.sql"),
    "utf-8"
  );

  await client.query("BEGIN");
  try {
    await client.query(sql);
    await client.query("COMMIT");
    console.log("seed data applied");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("seed failed:", err);
    process.exit(1);
  }

  await client.end();
}

seed();
