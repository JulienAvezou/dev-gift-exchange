import { afterEach, expect, test, vi } from "vitest";
import { findAlternativeArticle } from "@/lib/dev-api";
import { articlePayload, posts } from "../support/articles";

afterEach(() => vi.unstubAllGlobals());

test("only suggests a public DEV article with the assigned author's numeric ID", async () => {
  const alternative = articlePayload(posts[1]);
  const fetch = vi.fn(async () => Response.json([
    { ...alternative, url: "https://example.org/sage/post" },
    { ...alternative, published: false },
    { ...alternative, id: 105 },
    { ...alternative, user: { ...alternative.user, user_id: 99 } },
    alternative,
  ]));
  vi.stubGlobal("fetch", fetch);

  expect(await findAlternativeArticle("sage", "12", "105")).toMatchObject({
    articleId: 102, userId: 12, url: alternative.url,
  });
  expect(fetch).toHaveBeenCalledWith("https://dev.to/api/articles?username=sage&per_page=10", expect.anything());
});

test("returns no alternative when the author has no other public posts", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([articlePayload(posts[4])])));
  expect(await findAlternativeArticle("sage", "12", "105")).toBeNull();
});
