import { z } from "zod";
import { AppError } from "./errors";
import { trustedImage } from "./media";
import type { ValidatedArticle } from "./model";
import { accountName, devUrl } from "./validation";

const positiveId = z.number().int().positive();
const optionalText = z.string().nullish();
const articleResponse = z.object({
  type_of: z.literal("article"),
  id: positiveId,
  title: z.string().trim().min(1).max(500),
  url: devUrl,
  published: z.boolean().optional(),
  published_at: z.string().nullish(),
  cover_image: optionalText,
  tags: z.union([z.string(), z.array(z.string())]).nullish(),
  tag_list: z.union([z.string(), z.array(z.string())]).nullish(),
  reading_time_minutes: z.number().int().min(0).nullish(),
  user: z.object({
    user_id: positiveId,
    username: accountName,
    name: optionalText,
    profile_image_90: optionalText,
    profile_image: optionalText,
  }),
});

function unavailable() {
  return new AppError("dev_unavailable", "DEV is temporarily unavailable. Please try again in a moment.", 503);
}

async function forem(path: string, timeout = 4500): Promise<unknown | null> {
  try {
    const response = await fetch(`https://dev.to/api/${path}`, {
      headers: { Accept: "application/vnd.forem.api-v1+json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
    });
    if (response.status === 404 || response.status === 410) return null;
    if (!response.ok) throw unavailable();
    return await response.json();
  } catch {
    throw unavailable();
  }
}

function normalizeArticle(payload: unknown): ValidatedArticle | null {
  if (payload === null) return null;
  const parsed = articleResponse.safeParse(payload);
  if (!parsed.success) throw unavailable();
  return toValidatedArticle(parsed.data);
}

function toValidatedArticle(article: z.output<typeof articleResponse>): ValidatedArticle | null {
  if (article.published === false || article.published_at === null) return null;
  const rawTags = article.tags ?? article.tag_list ?? [];
  const tags = (typeof rawTags === "string" ? rawTags.split(",") : rawTags)
    .map((tag) => tag.trim())
    .filter((tag) => /^[a-z0-9_-]{1,40}$/i.test(tag));
  return {
    articleId: article.id,
    userId: article.user.user_id,
    url: article.url.url,
    title: article.title,
    username: article.user.username,
    author: article.user.name?.trim().slice(0, 120) || null,
    avatar: trustedImage(article.user.profile_image_90) ?? trustedImage(article.user.profile_image),
    cover: trustedImage(article.cover_image),
    tags: [...new Set(tags)].slice(0, 8),
    readingTime: article.reading_time_minutes ?? null,
  };
}

export async function articleByPath(namespace: string, slug: string) {
  return normalizeArticle(await forem(`articles/${encodeURIComponent(namespace)}/${encodeURIComponent(slug)}`));
}

export async function articleById(id: string, timeout?: number) {
  return normalizeArticle(await forem(`articles/${encodeURIComponent(id)}`, timeout));
}

export async function findAlternativeArticle(username: string, userId: string, originalArticleId: string) {
  const parameters = new URLSearchParams({ username, per_page: "10" });
  const payload = await forem(`articles?${parameters}`, 2500);
  if (payload === null) return null;
  if (!Array.isArray(payload)) throw unavailable();
  for (const candidate of payload) {
    const parsed = articleResponse.safeParse(candidate);
    if (!parsed.success || String(parsed.data.user.user_id) !== userId || String(parsed.data.id) === originalArticleId) continue;
    const article = toValidatedArticle(parsed.data);
    if (article) return article;
  }
  return null;
}

export async function userIdByUsername(username: string) {
  const payload = await forem(`users/by_username?url=${encodeURIComponent(username)}`);
  if (payload === null) return null;
  const user = z.object({ id: positiveId }).safeParse(payload);
  if (!user.success) throw unavailable();
  return user.data.id;
}
