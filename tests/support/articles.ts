export interface Fixture {
  id: number;
  userId: number;
  username: string;
  slug: string;
  title: string;
  unavailableAtReveal?: boolean;
}

export const posts: Fixture[] = [
  { id: 101, userId: 11, username: "river", slug: "reading-the-river", title: "How I learned to read a codebase" },
  { id: 102, userId: 12, username: "sage", slug: "growing-small-tools", title: "The quiet joy of growing small tools" },
  { id: 103, userId: 13, username: "indigo", slug: "a-little-css", title: "A little CSS goes a long way" },
  { id: 104, userId: 11, username: "river", slug: "another-article", title: "Another article from River" },
  { id: 105, userId: 12, username: "sage", slug: "withdrawn-article", title: "A withdrawn DEV post", unavailableAtReveal: true },
  { id: 106, userId: 14, username: "maple", slug: "private-article", title: "A private DEV post", unavailableAtReveal: true },
];

export function articlePayload(post: Fixture) {
  return {
    type_of: "article",
    id: post.id,
    title: post.title,
    url: `https://dev.to/${post.username}/${post.slug}`,
    published_at: "2026-01-01T00:00:00Z",
    tags: ["webdev", "learning"],
    cover_image: null,
    reading_time_minutes: 4,
    user: { user_id: post.userId, username: post.username, name: post.username[0].toUpperCase() + post.username.slice(1), profile_image_90: null },
  };
}

export function fixtureResponse(input: string | URL | Request, renamed = "river") {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://dev.to") return null;
  if (url.pathname.endsWith("/temporarily-unavailable")) return new Response(null, { status: 429 });
  if (url.pathname === "/api/users/by_username") {
    return url.searchParams.get("url") === renamed ? Response.json({ id: 11 }) : new Response(null, { status: 404 });
  }
  if (url.pathname === "/api/articles") {
    const username = url.searchParams.get("username");
    return Response.json(posts.filter((post) => post.username === username && !post.unavailableAtReveal).map(articlePayload));
  }
  const post = posts.find((item) =>
    url.pathname === `/api/articles/${item.id}` || url.pathname === `/api/articles/${item.username}/${item.slug}`);
  // Path lookup represents signup. The ID lookup models a post withdrawn by reveal time.
  if (!post || (post.unavailableAtReveal && url.pathname === `/api/articles/${post.id}`)) return new Response(null, { status: 404 });
  return Response.json(articlePayload(post));
}
