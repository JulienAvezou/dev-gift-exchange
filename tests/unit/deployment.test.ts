import { Pool } from "pg";
import { afterEach, expect, test, vi } from "vitest";
import { GET as stats } from "@/app/api/stats/route";
import { closeDatabase, database } from "@/lib/db";

const pool = vi.hoisted(() => ({ on: vi.fn(), end: vi.fn(), query: vi.fn() }));
vi.mock("pg", () => ({ Pool: vi.fn(function () { return pool; }) }));
vi.mock("next/cache", () => ({ unstable_cache: (query: unknown) => query }));

afterEach(async () => {
  await closeDatabase();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const baseUrl = "postgresql://postgres.example:fake%40password@aws-0-us-east-1.pooler.supabase.com:6543/postgres";

test("uses the bundled CA with verified TLS for a shared Supabase pooler URI", () => {
  vi.stubEnv("DATABASE_URL", baseUrl);
  database();
  expect(Pool).toHaveBeenCalledWith(expect.objectContaining({
    connectionString: `${baseUrl}?sslmode=verify-full&sslrootcert=.%2Fsupabase%2Fprod-ca-2021.crt`,
  }));
});

test.each([
  `${baseUrl}?sslmode=verify-full&sslrootcert=custom.crt`,
  "postgresql://exchange_test@127.0.0.1:5432/postgres",
])("preserves explicitly configured certificates and local connections", (connectionString) => {
  vi.stubEnv("DATABASE_URL", connectionString);
  database();
  expect(Pool).toHaveBeenCalledWith(expect.objectContaining({ connectionString }));
});

test("logs a database failure code without logging the raw error or changing the public response", async () => {
  vi.stubEnv("DATABASE_URL", baseUrl);
  pool.query.mockRejectedValueOnce(Object.assign(new Error("private connection details"), { code: "28P01" }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  const response = await stats();
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ error: { code: "unavailable" } });
  expect(log.mock.calls).toEqual([["Gift Exchange stats unavailable", { stage: "event_schedule", code: "28P01" }]]);
});

test("keeps registration open when the schedule loaded and the count failed", async () => {
  vi.stubEnv("DATABASE_URL", baseUrl);
  pool.query.mockResolvedValueOnce({ rows: [{
    id: "event-id",
    edition: 2026,
    registration_opens_at: new Date("2026-12-09T18:00:00Z"),
    registration_closes_at: new Date("2026-12-21T23:59:00Z"),
    reveal_at: new Date("2026-12-23T18:00:00Z"),
    server_now: new Date("2026-12-10T04:00:00Z"),
  }] }).mockRejectedValueOnce(new Error("query timed out"));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});

  const response = await stats();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ state: "registration_open", participantCount: null });
  expect(log).toHaveBeenCalledWith("Gift Exchange stats unavailable", { stage: "participant_count", code: "TIMEOUT" });
});
