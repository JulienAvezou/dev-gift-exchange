export interface Fixture {
  id: number;
  userId: number;
  username: string;
  slug: string;
  title: string;
}

export const posts: Fixture[] = [
  { id: 101, userId: 11, username: "river", slug: "reading-the-river", title: "How I learned to read a codebase" },
  { id: 102, userId: 12, username: "sage", slug: "growing-small-tools", title: "The quiet joy of growing small tools" },
  { id: 103, userId: 13, username: "indigo", slug: "a-little-css", title: "A little CSS goes a long way" },
  { id: 104, userId: 11, username: "river", slug: "another-article", title: "Another article from River" },
];

export function fixtureResponse(input: string | URL | Request, renamed = "river") {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://dev.to") return null;
  if (url.pathname.endsWith("/temporarily-unavailable")) return new Response(null, { status: 429 });
  if (url.pathname === "/api/users/by_username") {
    return url.searchParams.get("url") === renamed ? Response.json({ id: 11 }) : new Response(null, { status: 404 });
  }
  const post = posts.find((item) =>
    url.pathname === `/api/articles/${item.id}` || url.pathname === `/api/articles/${item.username}/${item.slug}`);
  if (!post) return new Response(null, { status: 404 });
  return Response.json({
    type_of: "article",
    id: post.id,
    title: post.title,
    url: `https://dev.to/${post.username}/${post.slug}`,
    published_at: "2026-01-01T00:00:00Z",
    tags: ["webdev", "learning"],
    cover_image: null,
    reading_time_minutes: 4,
    user: { user_id: post.userId, username: post.username, name: post.username[0].toUpperCase() + post.username.slice(1), profile_image_90: null },
  });
}
