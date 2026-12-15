import { readFile } from "node:fs/promises";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { posts } from "../support/articles";

async function control(request: APIRequestContext, path: string) {
  const response = await request.post("http://127.0.0.1:3198" + path);
  expect(response.status(), await response.text()).toBe(204);
}

function submission(request: APIRequestContext, index: number) {
  const { username, slug } = posts[index];
  return request.post("/api/participate", { data: { url: `https://dev.to/${username}/${slug}`, ownsArticle: true } });
}

async function download(page: Page, link: string) {
  const event = page.waitForEvent("download");
  await page.getByRole("link", { name: link }).click();
  const file = await event;
  expect(await file.failure()).toBeNull();
  return { name: file.suggestedFilename(), content: await readFile((await file.path())!) };
}

function expectSocialCard(bytes: Buffer) {
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  expect(bytes.readUInt32BE(16)).toBe(1200);
  expect(bytes.readUInt32BE(20)).toBe(630);
}

test.beforeEach(({ request }) => control(request, "/reset"));

test("joins, copies links, stays wrapped until release, then unwraps and downloads both cards", async ({ page, request, context }, info) => {
  const origin = "http://127.0.0.1:3197";
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gift a post. Unwrap a new perspective.");
  await expect(page.getByText("Be the first to join the exchange.")).toBeVisible();
  await page.screenshot({ path: info.outputPath("landing-desktop.png"), fullPage: true });
  expectSocialCard(await (await request.get("/opengraph-image")).body());

  await page.getByLabel("Your DEV article").fill("https://dev.to/river/reading-the-river?from=exchange");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Count me in!" }).click();
  await expect(page).toHaveURL(/\/success\/river$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("@river");
  await expect(page.getByText(posts[0].title)).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.getByRole("button", { name: "Copy reveal link" }).click();
  await expect(page.getByRole("status")).toContainText("Reveal link copied!");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(origin + "/gift/river");
  await page.getByRole("button", { name: "Copy invitation link" }).click();
  await expect(page.getByText("Invitation link copied!")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^http:\/\/127\.0\.0\.1:3197\/?$/);
  const participation = await download(page, "Download participation PNG");
  expectSocialCard(participation.content);
  const calendar = await download(page, "Add to calendar");
  expect(calendar.name).toMatch(/\.ics$/);
  expect(calendar.content.toString()).toContain(`URL:${origin}/gift/river`);

  await page.getByRole("link", { name: "Visit my reveal page" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unwrap my gift" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Copy invitation link" })).toBeVisible();
  expect((await submission(request, 1)).status()).toBe(201);
  await control(request, "/close?reveal=120");
  await control(request, "/match");
  const early = await request.get("/api/gift/river?unwrap");
  expect(await early.json()).not.toHaveProperty("gift");
  expect((await request.get("/api/share/reveal/river")).status()).toBe(404);
  const html = await request.get("/gift/river");
  expect(html.headers()["x-robots-tag"]).toContain("noindex");
  expect(await html.text()).not.toContain(posts[1].title);
  expect((await submission(request, 2)).status()).toBe(409);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The gifts are wrapped!" })).toBeVisible();
  await expect(page.getByLabel("Your DEV article")).toHaveCount(0);
  await page.clock.install();
  await page.getByLabel("DEV username").fill("@river");
  await page.getByRole("button", { name: "Find my gift" }).click();
  await expect(page).toHaveURL(/\/gift\/river$/);
  const unwrap = page.getByRole("button", { name: "Unwrap my gift" });
  await expect(unwrap).toBeDisabled();
  await control(request, "/close?reveal=-1");
  await page.clock.fastForward(125_000);
  await expect(unwrap).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByText(posts[1].title)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy invitation link" })).toHaveCount(0);
  await unwrap.click();
  await expect(page.getByRole("heading", { name: "Your gift is here!" })).toBeVisible();
  await expect(page.getByRole("heading", { name: posts[1].title })).toBeVisible();
  await expect(page.getByRole("link", { name: "Read my gift on DEV" })).toHaveAttribute("href", "https://dev.to/sage/growing-small-tools");
  const reveal = await download(page, "Download reveal PNG");
  expectSocialCard(reveal.content);
  expect(reveal.content.equals(participation.content)).toBe(false);
  await page.screenshot({ path: info.outputPath("gift-desktop.png"), fullPage: true });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your gift is here!" })).toBeVisible();
});

test("works in mobile dark mode and offers a recovery path for unknown usernames", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Toggle light or dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.screenshot({ path: info.outputPath("landing-mobile-dark.png"), fullPage: true });
  await page.goto("/gift/not-registered");
  await expect(page.getByRole("heading", { name: "We couldn’t find that gift" })).toBeVisible();
  await expect(page.getByLabel("DEV username")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the exchange" })).toBeVisible();
});

test("allows retrying a gift while matching is pending", async ({ page, request }) => {
  expect((await submission(request, 0)).status()).toBe(201);
  expect((await submission(request, 1)).status()).toBe(201);
  await control(request, "/close?reveal=-1");
  await page.goto("/gift/river");
  await expect(page.getByRole("heading", { name: "Your gift is almost ready" })).toBeVisible();
  await control(request, "/match");
  await page.getByRole("button", { name: "Retry gift status" }).click();
  await expect(page.getByRole("button", { name: "Unwrap my gift" })).toBeEnabled();
});

test("offers a public post by the assigned author after the original gift is withdrawn", async ({ page, request }) => {
  expect((await submission(request, 0)).status()).toBe(201);
  expect((await submission(request, 4)).status()).toBe(201);
  await control(request, "/close?reveal=120");
  await control(request, "/match");
  const early = await (await request.get("/api/gift/river?unwrap")).json();
  expect(early).toMatchObject({ status: "wrapped" });
  expect(early).not.toHaveProperty("alternativeArticle");
  expect((await request.get("/api/share/reveal/river")).status()).toBe(404);

  await control(request, "/close?reveal=-1");
  await page.goto("/gift/river");
  await page.getByRole("button", { name: "Unwrap my gift" }).click();
  await expect(page.getByRole("heading", { name: "Your original gift is unavailable" })).toBeVisible();
  await expect(page.getByRole("heading", { name: posts[1].title })).toBeVisible();
  await expect(page.getByRole("link", { name: "Read this post on DEV" })).toHaveAttribute("href", "https://dev.to/sage/growing-small-tools");
  await expect(page.getByText(posts[4].title)).toHaveCount(0);
  expectSocialCard((await download(page, "Download reveal PNG")).content);

  const stored = await (await request.get("/api/gift/river")).json();
  expect(stored.gift.title).toBe(posts[4].title);
});

test("offers the author profile when a withdrawn gift has no public alternative", async ({ page, request }) => {
  expect((await submission(request, 0)).status()).toBe(201);
  expect((await submission(request, 5)).status()).toBe(201);
  await control(request, "/close?reveal=-1");
  await control(request, "/match");
  await page.goto("/gift/river");
  await page.getByRole("button", { name: "Unwrap my gift" }).click();
  await expect(page.getByRole("heading", { name: "Your original gift is unavailable" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Visit the author on DEV" })).toHaveAttribute("href", "https://dev.to/maple");
  await expect(page.getByText(posts[5].title)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Download reveal PNG" })).toHaveCount(0);
  expectSocialCard(await (await request.get("/api/share/reveal/river")).body());
});
