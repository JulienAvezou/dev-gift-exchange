export const siteName = "The DEV Gift Exchange";
export const siteTitle = "The DEV Gift Exchange — Gift a Post. Unwrap a New Perspective.";
export const siteDescription = "A festive knowledge exchange for the DEV community. Gift one of your DEV articles and discover a new perspective from another developer.";
export const hashtag = "#DEVGiftExchange";

export function appOrigin() {
  const value = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const url = new URL(value);
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) {
    throw new Error("Set NEXT_PUBLIC_APP_URL to the application's HTTP(S) origin.");
  }
  return url.origin;
}

export function giftPath(slug: string) {
  return `/gift/${encodeURIComponent(slug)}`;
}

export function giftUrl(slug: string) {
  return new URL(giftPath(slug), appOrigin()).href;
}
