import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { database } from "./db";
import { AppError } from "./errors";

export async function limitRequest(request: Request, action: "participate" | "lookup") {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32) throw new AppError("unconfigured", "The exchange is temporarily unavailable.", 503);
  const address = process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.trim() : null;
  const key = address && isIP(address) ? address : "shared";
  const bucket = new Date(Math.floor(Date.now() / 600_000) * 600_000);
  const hash = createHmac("sha256", secret).update(`${action}\n${bucket.toISOString()}\n${key}`).digest("hex");
  const limit = action === "participate" ? 12 : 35;
  const { rows } = await database().query<{ attempts: number }>(
    `with expired as (
      delete from exchange.rate_limits where bucket_start < $1::timestamptz - interval '1 hour'
    )
    insert into exchange.rate_limits (bucket_start, client_key, attempts) values ($1,$2,1)
    on conflict (bucket_start, client_key) do update set attempts = exchange.rate_limits.attempts + 1
    where exchange.rate_limits.attempts < $3
    returning attempts`,
    [bucket, hash, limit],
  );
  if (!rows.length) throw new AppError("rate_limited", "Too many attempts. Please wait a few minutes and try again.", 429);
}
