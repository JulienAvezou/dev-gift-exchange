import { unstable_cache } from "next/cache";
import { database } from "./db";
import { AppError, notFoundError } from "./errors";
import { activeEventSlug, publicEvent, type EventRow } from "./events-store";
import { giftStatus } from "./event";
import { articleFrom, participantFrom, type ArticleRow } from "./participants";
import { revealName } from "./validation";
import { articleById, findAlternativeArticle } from "./dev-api";
import type { Article, GiftSnapshot, ValidatedArticle } from "./model";

interface GiftRow extends EventRow {
  dev_username: string;
  reveal_slug: string;
  author_avatar_url: string | null;
  gift: (ArticleRow & { article_id: string; user_id: string }) | null;
}

const liveArticle = unstable_cache((id: string) => articleById(id, 2500), ["revealed-dev-article"], { revalidate: 300 });
const alternativeArticle = unstable_cache(findAlternativeArticle, ["revealed-dev-alternative"], { revalidate: 300 });

function publicArticle({ url, title, username, author, avatar, cover, tags, readingTime }: ValidatedArticle): Article {
  return { url, title, username, author, avatar, cover, tags, readingTime };
}

export async function getGift(input: string, mode: "status" | "gift" | "check" = "status"): Promise<GiftSnapshot> {
  const slug = revealName.safeParse(input);
  if (!slug.success) throw notFoundError();
  const { rows: [row] } = await database().query<GiftRow>(
    `with time as materialized (select clock_timestamp() as now)
     select e.id, e.slug, e.edition, e.registration_opens_at, e.registration_closes_at,
       e.reveal_at, e.matched_at, time.now as server_now, p.dev_username, p.reveal_slug, p.author_avatar_url,
       case when g.id is not null then jsonb_build_object(
         'article_id', g.dev_article_id::text, 'user_id', g.dev_user_id::text,
         'dev_username', g.dev_username, 'article_url', g.article_url,
         'article_title', g.article_title, 'author_name', g.author_name, 'author_avatar_url', g.author_avatar_url,
         'article_cover_url', g.article_cover_url, 'article_tags', g.article_tags,
         'reading_time_minutes', g.reading_time_minutes
       ) end as gift
     from exchange.events e cross join time
     join exchange.participants p on p.event_id = e.id
     left join exchange.participants g on $3 and time.now >= e.reveal_at and e.matched_at is not null
       and g.event_id = e.id and g.id = p.matched_participant_id
     where e.slug = $1 and p.reveal_slug = $2`,
    [activeEventSlug(), slug.data, mode !== "status"],
  );
  if (!row) throw notFoundError();
  const event = publicEvent(row);
  const status = giftStatus(event, row.server_now.getTime(), Boolean(row.matched_at));
  const snapshot: GiftSnapshot = { event, status, participant: participantFrom(row) };
  if (status !== "ready" || mode === "status") return snapshot;
  if (!row.gift) return { ...snapshot, status: "pending" };
  snapshot.gift = articleFrom(row.gift);

  if (mode === "check") {
    try {
      const live = await liveArticle(row.gift.article_id);
      if (!live || String(live.articleId) !== row.gift.article_id || String(live.userId) !== row.gift.user_id) {
        snapshot.articleRemoved = true;
        const alternative = await alternativeArticle(row.gift.dev_username, row.gift.user_id, row.gift.article_id);
        if (alternative) snapshot.alternativeArticle = publicArticle(alternative);
      } else {
        snapshot.gift = publicArticle(live);
      }
    } catch {
      // Treat a failed original lookup as temporary and a failed alternative lookup as profile-only.
    }
  }
  return snapshot;
}

export function assertRevealCardAvailable(snapshot: GiftSnapshot) {
  if (snapshot.status !== "ready" || !snapshot.gift) {
    throw new AppError("gift_unavailable", "This gift card will be available after the reveal and matching are complete.", 404);
  }
  return snapshot.gift;
}
