import { randomUUID } from "node:crypto";
import { database, inTransaction } from "./db";
import { AppError, notFoundError } from "./errors";
import { activeEventSlug, assertRegistrationOpen, readEvent } from "./events-store";
import type { Article, Participant, ValidatedArticle } from "./model";
import { trustedImage } from "./media";
import { devUrl, revealName } from "./validation";
import { userIdByUsername } from "./dev-api";

export interface ArticleRow {
  dev_username: string;
  article_url: string;
  article_title: string;
  author_name: string | null;
  author_avatar_url: string | null;
  article_cover_url: string | null;
  article_tags: string[];
  reading_time_minutes: number | null;
}

interface ParticipantRow extends ArticleRow {
  reveal_slug: string;
}

export function participantFrom(row: Pick<ParticipantRow, "dev_username" | "reveal_slug" | "author_avatar_url">): Participant {
  return { username: row.dev_username, slug: row.reveal_slug, avatar: trustedImage(row.author_avatar_url) };
}

export function articleFrom(row: ArticleRow): Article {
  return {
    url: devUrl.parse(row.article_url).url,
    title: row.article_title,
    username: row.dev_username,
    author: row.author_name,
    avatar: trustedImage(row.author_avatar_url),
    cover: trustedImage(row.article_cover_url),
    tags: row.article_tags,
    readingTime: row.reading_time_minutes,
  };
}

export async function getParticipant(input: string) {
  const slug = revealName.safeParse(input);
  if (!slug.success) throw notFoundError();
  const { rows: [row] } = await database().query<ParticipantRow>(
    `select p.dev_username, p.reveal_slug, p.article_url, p.article_title, p.author_name,
       p.author_avatar_url, p.article_cover_url, p.article_tags, p.reading_time_minutes
     from exchange.participants p join exchange.events e on e.id = p.event_id
     where e.slug = $1 and p.reveal_slug = $2`,
    [activeEventSlug(), slug.data],
  );
  if (!row) throw notFoundError();
  return { participant: participantFrom(row), article: articleFrom(row) };
}

export async function findRevealSlug(username: string) {
  const event = activeEventSlug();
  const { rows: [existing] } = await database().query<{ reveal_slug: string }>(
    `select p.reveal_slug from exchange.participants p join exchange.events e on e.id = p.event_id
     where e.slug = $1 and p.reveal_slug = $2`,
    [event, username],
  );
  if (existing) return existing.reveal_slug;
  const userId = await userIdByUsername(username);
  if (userId === null) throw notFoundError();
  const { rows: [row] } = await database().query<{ reveal_slug: string }>(
    `select p.reveal_slug from exchange.participants p join exchange.events e on e.id = p.event_id
     where e.slug = $1 and p.dev_user_id = $2`,
    [event, userId],
  );
  if (!row) throw notFoundError();
  return row.reveal_slug;
}

export async function registerArticle(article: ValidatedArticle) {
  try {
    return await inTransaction(async (client) => {
      const event = await readEvent(activeEventSlug(), client, true);
      assertRegistrationOpen(event);
      const { rows: [existing] } = await client.query<ParticipantRow & { dev_article_id: string }>(
        `select dev_username, reveal_slug, author_avatar_url, dev_article_id
         from exchange.participants
         where event_id = $1 and (dev_user_id = $2 or dev_article_id = $3)
         order by (dev_user_id = $2) desc limit 1`,
        [event.id, article.userId, article.articleId],
      );
      if (existing) return {
        kind: existing.dev_article_id === String(article.articleId) ? "duplicate_article" : "duplicate_author",
        participant: participantFrom(existing),
      } as const;

      const { rowCount } = await client.query("select 1 from exchange.participants where event_id = $1 and reveal_slug = $2",
        [event.id, article.username]);
      const slug = rowCount ? `${article.username.slice(0, 56)}--${randomUUID()}` : article.username;
      const { rows: [row] } = await client.query<ParticipantRow>(
        `insert into exchange.participants (
           event_id, dev_user_id, dev_article_id, dev_username, reveal_slug, article_url, article_title,
           author_name, author_avatar_url, article_cover_url, article_tags, reading_time_minutes
         ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         returning dev_username, reveal_slug, author_avatar_url`,
        [event.id, article.userId, article.articleId, article.username, slug, article.url, article.title,
          article.author, article.avatar, article.cover, article.tags, article.readingTime],
      );
      return { kind: "registered", participant: participantFrom(row) } as const;
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "GX001") {
      throw new AppError("closed", "Registrations have closed. You can still find your reveal page by username.", 409);
    }
    throw error;
  }
}
