import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { Pool } from "pg";

const exec = promisify(execFile);

async function openPort() {
  const server = createServer();
  return new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address !== "string") resolve(address.port);
        else reject(new Error("Could not reserve a local test port."));
      });
    });
  });
}

export async function isolatedPostgres() {
  const port = await openPort();
  const folder = await mkdtemp(join(tmpdir(), "dev-gift-pg-"));
  const data = join(folder, "data");
  let started = false;
  let pool: Pool | undefined;

  async function stop() {
    await pool?.end();
    if (started) await exec("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
    await rm(folder, { recursive: true, force: true });
  }

  try {
    await exec("initdb", ["-D", data, "--username=exchange_test", "--auth=trust", "--encoding=UTF8", "--locale=C"]);
    await exec("pg_ctl", ["-D", data, "-l", join(folder, "postgres.log"), "-o", `-h 127.0.0.1 -p ${port} -k '${folder}'`, "-w", "start"]);
    started = true;
    const url = `postgresql://exchange_test@127.0.0.1:${port}/postgres`;
    pool = new Pool({ connectionString: url, max: 6 });
    await pool.query(await readFile("supabase/migrations/202612080001_exchange.sql", "utf8"));
    return { url, pool, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}

export async function openTestEvent(pool: Pool) {
  await pool.query("truncate exchange.events, exchange.participants, exchange.rate_limits");
  await pool.query(
    `insert into exchange.events (slug, edition, registration_opens_at, registration_closes_at, reveal_at)
     values ('test', 2026, clock_timestamp() - interval '1 hour', clock_timestamp() + interval '1 hour',
       clock_timestamp() + interval '2 hours')`,
  );
}

export async function closeTestEvent(pool: Pool, revealInSeconds: number) {
  await pool.query(
    `update exchange.events set registration_closes_at = least(registration_closes_at, clock_timestamp() - interval '30 seconds'),
       reveal_at = clock_timestamp() + make_interval(secs => $1)
     where slug = 'test'`,
    [revealInSeconds],
  );
}
