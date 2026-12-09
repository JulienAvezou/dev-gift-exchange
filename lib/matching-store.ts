import type { PoolClient } from "pg";
import { database, inTransaction } from "./db";
import { articleById } from "./dev-api";
import { AppError } from "./errors";
import { readEvent, type EventRow } from "./events-store";
import { validateMatches, type Assignment } from "./matching";

interface Entry {
  id: string;
  dev_user_id: string;
  dev_article_id: string;
  article_url: string;
}

function assertCanMatch(event: EventRow) {
  if (event.matched_at) throw new AppError("already_matched", "This edition has already been matched.", 409);
  if (event.server_now < event.registration_closes_at) {
    throw new AppError("registration_active", "Matching opens after registration closes.", 409);
  }
}

async function entriesFor(eventId: string, client?: PoolClient) {
  const { rows } = await (client ?? database()).query<Entry>(
    `select id, dev_user_id, dev_article_id, article_url from exchange.participants
     where event_id = $1 order by id`,
    [eventId],
  );
  return rows;
}

export async function matchingEntries(slug: string) {
  const event = await readEvent(slug);
  assertCanMatch(event);
  return entriesFor(event.id);
}

export async function checkAvailability(entries: Entry[]) {
  const checks: { url: string; kind: "removed" | "temporary" }[] = [];
  let index = 0;
  async function worker() {
    while (index < entries.length) {
      const entry = entries[index++];
      try {
        const article = await articleById(entry.dev_article_id);
        if (!article || String(article.articleId) !== entry.dev_article_id || String(article.userId) !== entry.dev_user_id) {
          checks.push({ url: entry.article_url, kind: "removed" });
        }
      } catch {
        checks.push({ url: entry.article_url, kind: "temporary" });
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, () => worker()));
  return checks.sort((first, second) => first.url.localeCompare(second.url));
}

export async function persistMatches(slug: string, original: Entry[], assignments: Assignment[]) {
  validateMatches(original.map((entry) => entry.id), assignments);
  return inTransaction(async (client) => {
    const event = await readEvent(slug, client, true);
    assertCanMatch(event);
    const actual = await entriesFor(event.id, client);
    if (actual.length !== original.length || actual.some((entry, index) =>
      entry.id !== original[index].id || entry.dev_article_id !== original[index].dev_article_id ||
      entry.dev_user_id !== original[index].dev_user_id || entry.article_url !== original[index].article_url)) {
      throw new Error("Participants changed during preflight. Run matching again.");
    }
    const { rowCount } = await client.query(
      `update exchange.participants p set matched_participant_id = assignments.gift
       from unnest($2::uuid[], $3::uuid[]) as assignments(recipient, gift)
       where p.event_id = $1 and p.id = assignments.recipient and p.matched_participant_id is null`,
      [event.id, assignments.map(({ recipient }) => recipient), assignments.map(({ gift }) => gift)],
    );
    if (rowCount !== actual.length) throw new Error("Assignments were incomplete and have been rolled back.");
    await client.query("update exchange.events set matched_at = clock_timestamp() where id = $1", [event.id]);
    return rowCount;
  });
}
