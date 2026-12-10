import { unstable_cache } from "next/cache";
import type { PoolClient } from "pg";
import { database } from "./db";
import { AppError } from "./errors";
import { eventState } from "./event";
import type { PublicEvent, PublicStats } from "./model";

export interface EventRow {
  id: string;
  slug: string;
  edition: number;
  registration_opens_at: Date;
  registration_closes_at: Date;
  reveal_at: Date;
  matched_at: Date | null;
  server_now: Date;
}

export function activeEventSlug() {
  return process.env.ACTIVE_EVENT_SLUG || "2026";
}

export async function readEvent(slug: string, client?: PoolClient, lock = false) {
  const db = client ?? database();
  const { rows: [event] } = await db.query<EventRow>(
    `select id, slug, edition, registration_opens_at, registration_closes_at, reveal_at, matched_at,
     clock_timestamp() as server_now from exchange.events where slug = $1 ${lock ? "for update" : ""}`,
    [slug],
  );
  if (!event) throw new AppError("unconfigured", "The exchange schedule is temporarily unavailable.", 503);
  if (lock) {
    const { rows: [{ now }] } = await db.query<{ now: Date }>("select clock_timestamp() as now");
    event.server_now = now;
  }
  return event;
}

export function publicEvent(row: EventRow): PublicEvent {
  const schedule = {
    edition: row.edition,
    registrationOpensAt: row.registration_opens_at.toISOString(),
    registrationClosesAt: row.registration_closes_at.toISOString(),
    revealAt: row.reveal_at.toISOString(),
  };
  return {
    ...schedule,
    serverNow: row.server_now.toISOString(),
    state: eventState(schedule, row.server_now.getTime()),
  };
}

export function assertRegistrationOpen(row: EventRow) {
  const { state } = publicEvent(row);
  if (state === "upcoming") {
    throw new AppError("not_open", "Registration hasn’t opened yet. Come back when the exchange begins.", 409);
  }
  if (row.matched_at || state !== "registration_open") {
    throw new AppError("closed", "Registrations are closed. You can still find your reveal page by username.", 409);
  }
}

const cachedCount = unstable_cache(async (event: { id: string; state: PublicEvent["state"] }) => {
  const { rows: [{ count }] } = await database().query<{ count: string }>(
    "select count(*) from exchange.participants where event_id = $1",
    [event.id],
  );
  return Number(count);
}, ["exchange-participant-count"], { revalidate: 20 });

export async function getStats(): Promise<PublicStats> {
  try {
    const row = await readEvent(activeEventSlug());
    const event = publicEvent(row);
    const participantCount = await cachedCount({ id: row.id, state: event.state }).catch((error: unknown) => {
      logStatsFailure("participant_count", error);
      return null;
    });
    return { event, participantCount };
  } catch (error) {
    if (!(error instanceof AppError)) logStatsFailure("event_schedule", error);
    throw error;
  }
}

function logStatsFailure(stage: string, error: unknown) {
  const value = error instanceof Error && "code" in error ? error.code : undefined;
  const code = typeof value === "string" && /^[A-Z0-9_]{1,64}$/.test(value)
    ? value
    : error instanceof Error && /timeout|timed out/i.test(error.message) ? "TIMEOUT" : "UNKNOWN";
  console.error("Gift Exchange stats unavailable", { stage, code });
}
