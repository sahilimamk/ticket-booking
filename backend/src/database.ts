import pg, { type Pool, type PoolClient } from "pg";
import { readdir, readFile } from "node:fs/promises";

export function openDatabase(connectionString: string) {
  return new pg.Pool({ connectionString, connectionTimeoutMillis: 5000 });
}

export async function transaction<T>(pool: Pool, work: (connection: PoolClient) => Promise<T>): Promise<T> {
  const connection = await pool.connect();
  let broken = false;
  try {
    await connection.query("BEGIN");
    const result = await work(connection);
    await connection.query("COMMIT");
    return result;
  } catch (error) {
    try { await connection.query("ROLLBACK"); }
    catch { broken = true; }
    throw error;
  } finally {
    connection.release(broken);
  }
}

export async function migrate(pool: Pool) {
  const directory = new URL("../migrations/", import.meta.url);
  await transaction(pool, async (connection) => {
    await connection.query("SELECT pg_advisory_xact_lock(hashtext(current_schema() || ':ticket-booking'))");
    await connection.query(await readFile(new URL("../schema.sql", import.meta.url), "utf8"));
    await connection.query("CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY)");
    const { rows } = await connection.query<{ name: string }>("SELECT name FROM migrations");
    const applied = new Set(rows.map(({ name }) => name));
    const files = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
    for (const name of files) {
      if (applied.has(name)) continue;
      await connection.query(await readFile(new URL(name, directory), "utf8"));
      await connection.query("INSERT INTO migrations (name) VALUES ($1)", [name]);
    }
  });
}
