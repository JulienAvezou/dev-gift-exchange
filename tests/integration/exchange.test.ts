import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { POST as participate } from "@/app/api/participate/route";
import { GET as gift } from "@/app/api/gift/[username]/route";
import { GET as revealCard } from "@/app/api/share/reveal/[username]/route";
import { closeDatabase } from "@/lib/db";
import { generateMatches } from "@/lib/matching";
import { checkAvailability, matchingEntries, persistMatches } from "@/lib/matching-store";
import { findRevealSlug } from "@/lib/participants";
import { fixtureResponse, posts } from "../support/articles";
import { closeTestEvent, isolatedPostgres, openTestEvent } from "../support/postgres";

const exec = promisify(execFile);

let db: Awaited<ReturnType<typeof isolatedPostgres>>;

beforeAll(async () => {
  db = await isolatedPostgres();
  process.env.DATABASE_URL = db.url;
  process.env.ACTIVE_EVENT_SLUG = "test";
  process.env.RATE_LIMIT_SECRET = "isolated-test-key-which-is-long-enough";
});

beforeEach(async () => {
  await openTestEvent(db.pool);
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => fixtureResponse(input, "river-renamed") ??
    new Response(null, { status: 404 })));
});

afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  await closeDatabase();
  await db?.stop();
});

function submit(index: number, path?: string) {
  const { username, slug } = posts[index];
  return participate(new Request("http://localhost/api/participate", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: path ?? `https://dev.to/${username}/${slug}?tracking=1`, ownsArticle: true }),
  }));
}

const context = { params: Promise.resolve({ username: "river" }) };
const request = new Request("http://localhost/api/gift/river");

async function prepare(revealInSeconds: number) {
  await Promise.all([submit(0), submit(1), submit(2)]);
  await closeTestEvent(db.pool, revealInSeconds);
  const entries = await matchingEntries("test");
  return { entries, assignments: generateMatches(entries.map(({ id }) => id)) };
}

describe("registration through PostgreSQL", () => {
  test("stores authoritative metadata, prevents duplicate articles and authors, and recovers renamed accounts", async () => {
    const first = await submit(0);
    expect(first.status).toBe(201);
    expect(await first.json()).toMatchObject({ username: "river", revealPath: "/gift/river" });
    const duplicate = await submit(0);
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({ error: { code: "duplicate_article" }, revealPath: "/gift/river" });
    expect(await (await submit(3)).json()).toMatchObject({ error: { code: "duplicate_author" } });
    expect(await findRevealSlug("river-renamed")).toBe("river");
    expect((await db.pool.query("select * from exchange.participants")).rows).toMatchObject([
      { dev_user_id: "11", dev_article_id: "101", article_url: "https://dev.to/river/reading-the-river" },
    ]);
  });

  test("concurrent attempts by the same author commit one entry", async () => {
    const results = await Promise.all([submit(0), submit(0), submit(3)]);
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    expect((await db.pool.query("select 1 from exchange.participants")).rowCount).toBe(1);
  });

  test("distinguishes missing and temporarily unavailable articles", async () => {
    expect((await submit(0, "https://dev.to/river/missing")).status).toBe(404);
    expect((await submit(0, "https://dev.to/river/temporarily-unavailable")).status).toBe(503);
  });

  test("enforces the deadline before contacting DEV", async () => {
    await closeTestEvent(db.pool, 60);
    expect(await (await submit(0)).json()).toMatchObject({ error: { code: "closed" } });
    expect(fetch).not.toHaveBeenCalled();
  });

  test("rechecks the deadline when validation finishes after registrations close", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      await closeTestEvent(db.pool, 60);
      return fixtureResponse(input);
    }));
    expect(await (await submit(0)).json()).toMatchObject({ error: { code: "closed" } });
    expect((await db.pool.query("select 1 from exchange.participants")).rowCount).toBe(0);
  });

  test("rejects an insertion at the SQL trigger even without an API check", async () => {
    await closeTestEvent(db.pool, 60);
    await expect(db.pool.query(
      `insert into exchange.participants (event_id, dev_user_id, dev_article_id, dev_username, reveal_slug, article_url, article_title)
       select id, 1, 2, 'river', 'river', 'https://dev.to/river/story', 'Test' from exchange.events`,
    )).rejects.toMatchObject({ code: "GX001" });
  });

  test("keeps a database-backed limit on repeated valid requests", async () => {
    const attempts = await Promise.all(Array.from({ length: 14 }, () => submit(0)));
    expect(attempts.filter(({ status }) => status === 429)).toHaveLength(2);
    expect(attempts.filter(({ status }) => status === 201)).toHaveLength(1);
  });
});

describe("matching and reveal", () => {
  test("runs the administrative dry run without writes, then persists exactly once", async () => {
    await prepare(60);
    const cli = ["--import", "tsx", "--import", "./tests/support/stub-forem.ts", "scripts/generate-matches.ts", "--event=test"];
    expect((await exec(process.execPath, [...cli, "--dry-run"])).stdout).toContain("Dry run passed");
    expect((await db.pool.query("select matched_at from exchange.events")).rows).toEqual([{ matched_at: null }]);
    expect((await exec(process.execPath, cli)).stdout).toContain("Matched 3 participants");
    await expect(exec(process.execPath, cli)).rejects.toMatchObject({ stderr: expect.stringContaining("already been matched") });
  });

  test("allows exactly one concurrent matching transaction and commits a full circle", async () => {
    const { entries, assignments } = await prepare(60);
    expect(await checkAvailability(entries)).toEqual([]);
    const results = await Promise.allSettled([
      persistMatches("test", entries, assignments),
      persistMatches("test", entries, generateMatches(entries.map(({ id }) => id))),
    ]);
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    await expect(matchingEntries("test")).rejects.toMatchObject({ code: "already_matched" });
    const { rows } = await db.pool.query("select id, matched_participant_id from exchange.participants");
    expect(rows.every((row) => row.id !== row.matched_participant_id)).toBe(true);
    expect(new Set(rows.map((row) => row.matched_participant_id))).toEqual(new Set(rows.map((row) => row.id)));
  });

  test("rolls back both assignments and completion if a deferred write fails", async () => {
    const { entries, assignments } = await prepare(60);
    await db.pool.query(`create function exchange.reject_test_update() returns trigger language plpgsql as $$
      begin raise exception 'forced transaction failure'; end $$;
      create constraint trigger reject_test_update after update on exchange.participants
      deferrable initially deferred for each row execute function exchange.reject_test_update()`);
    try {
      await expect(persistMatches("test", entries, assignments)).rejects.toThrow("forced transaction failure");
    } finally {
      await db.pool.query("drop trigger reject_test_update on exchange.participants; drop function exchange.reject_test_update()");
    }
    expect((await db.pool.query("select matched_at from exchange.events")).rows).toEqual([{ matched_at: null }]);
    expect((await db.pool.query("select 1 from exchange.participants where matched_participant_id is not null")).rowCount).toBe(0);
  });

  test("withholds article and image data until both time and matching allow reveal", async () => {
    const { entries, assignments } = await prepare(60);
    await persistMatches("test", entries, assignments);
    const early = await gift(request, context);
    expect(early.headers.get("cache-control")).toContain("no-store");
    expect(await early.json()).not.toHaveProperty("gift");
    const earlyCard = await revealCard(request, context);
    expect(earlyCard.status).toBe(404);
    expect(earlyCard.headers.get("content-type")).toContain("application/json");
    await db.pool.query("update exchange.events set reveal_at = clock_timestamp() - interval '1 second'");
    const result = await (await gift(request, context)).json();
    expect(result.status).toBe("ready");
    expect(result.gift.username).not.toBe("river");
    expect(result.gift.title).toBeTruthy();
  });

  test("reports pending if the reveal arrives before matching", async () => {
    await prepare(-1);
    const response = await gift(request, context);
    expect(await response.json()).toMatchObject({ status: "pending" });
    expect((await revealCard(request, context)).status).toBe(404);
  });
});
