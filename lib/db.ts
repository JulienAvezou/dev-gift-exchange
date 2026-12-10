import { Pool, type PoolClient } from "pg";
import { AppError } from "./errors";

let pool: Pool | undefined;

export function database() {
  if (!pool) {
    const configuredUrl = process.env.DATABASE_URL;
    if (!configuredUrl) throw new AppError("unconfigured", "The exchange schedule is temporarily unavailable.", 503);
    const url = new URL(configuredUrl);
    let connectionString = configuredUrl;
    if (url.hostname.toLowerCase().endsWith(".pooler.supabase.com") && !url.searchParams.has("sslrootcert")) {
      url.searchParams.set("sslmode", "verify-full");
      url.searchParams.set("sslrootcert", "./supabase/prod-ca-2021.crt");
      connectionString = url.href;
    }
    pool = new Pool({
      connectionString,
      max: 4,
      connectionTimeoutMillis: 4_000,
      idleTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    pool.on("error", () => console.error("Gift Exchange database idle connection failed"));
  }
  return pool;
}

export async function closeDatabase() {
  const existing = pool;
  pool = undefined;
  await existing?.end();
}

export async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await database().connect();
  let reusable = true;
  try {
    await client.query("begin");
    await client.query("set local statement_timeout = '15s'");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      reusable = false;
    }
    throw error;
  } finally {
    client.release(!reusable);
  }
}
