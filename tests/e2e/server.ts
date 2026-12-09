import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { closeDatabase } from "../../lib/db";
import { generateMatches } from "../../lib/matching";
import { matchingEntries, persistMatches } from "../../lib/matching-store";
import { closeTestEvent, isolatedPostgres, openTestEvent } from "../support/postgres";

async function run() {
  const postgres = await isolatedPostgres();
  let stopped = false;
  process.env.DATABASE_URL = postgres.url;
  process.env.ACTIVE_EVENT_SLUG = "test";
  await openTestEvent(postgres.pool);

  const control = createServer(async (request, response) => {
    try {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      if (request.method !== "POST") { response.writeHead(405).end(); return; }
      if (url.pathname === "/reset") await openTestEvent(postgres.pool);
      else if (url.pathname === "/close") await closeTestEvent(postgres.pool, Number(url.searchParams.get("reveal")));
      else if (url.pathname === "/match") {
        const entries = await matchingEntries("test");
        await persistMatches("test", entries, generateMatches(entries.map(({ id }) => id)));
      } else { response.writeHead(404).end(); return; }
      response.writeHead(204).end();
    } catch (error) {
      response.writeHead(500).end(error instanceof Error ? error.message : "Could not update test event.");
    }
  });

  async function stop() {
    if (stopped) return;
    stopped = true;
    control.close();
    if (next?.exitCode === null) next.kill("SIGTERM");
    await closeDatabase();
    await postgres.stop();
  }

  process.once("SIGTERM", () => void stop().finally(() => process.exit()));
  process.once("SIGINT", () => void stop().finally(() => process.exit()));
  control.listen(3198, "127.0.0.1");
  const stub = pathToFileURL(process.cwd() + "/tests/support/stub-forem.ts").href;
  const next = spawn(process.execPath, ["--import", "tsx", "--import", stub, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3197"], {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "production",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3197",
      RATE_LIMIT_SECRET: "isolated-browser-test-key-with-32-characters",
    },
  });
  next.once("exit", (code) => void stop().finally(() => process.exit(code ?? 0)));
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
