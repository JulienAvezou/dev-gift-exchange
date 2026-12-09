import { describe, expect, test } from "vitest";
import { calendarEvent } from "@/lib/calendar";
import { countdownParts, eventState, giftStatus } from "@/lib/event";
import { generateMatches, validateMatches } from "@/lib/matching";
import { trustedImage } from "@/lib/media";
import { participationCaption, revealCaption, socialLinks } from "@/lib/sharing";
import { devUrl, participationInput } from "@/lib/validation";

describe("DEV article URLs", () => {
  test("normalizes a DEV URL while preserving the article slug and allowing organizations", () => {
    expect(devUrl.parse(" https://DEV.TO/Forem/meaningful-post_1/?utm_source=test#comments ")).toEqual({
      namespace: "forem", slug: "meaningful-post_1", url: "https://dev.to/forem/meaningful-post_1",
    });
  });

  test.each([
    "http://dev.to/a/abc", "https://www.dev.to/a/abc", "https://dev.to.evil.example/a/abc",
    "https://dev.to@evil.example/a/abc", "https://u:p@dev.to/a/abc", "https://@dev.to/a/abc",
    "https://dev.to:443/a/abc", "https://dev.to:8443/a/abc", "https://dev.to./a/abc",
    "https://dev.to/a", "https://dev.to/a/abc/comment", "https://dev.to/a/x/../abc",
    "https://dev.to/a/%2f", "https://dev.to//a/abc", "https://dev.to/a\\abc",
  ])("rejects invalid or unsupported URL %s", (url) => {
    expect(devUrl.safeParse(url).success).toBe(false);
  });

  test("requires authorship confirmation and rejects honeypot submissions", () => {
    const url = "https://dev.to/a/abc";
    expect(participationInput.safeParse({ url, ownsArticle: false }).success).toBe(false);
    expect(participationInput.safeParse({ url, ownsArticle: true, website: "spam" }).success).toBe(false);
    expect(participationInput.safeParse({ url, ownsArticle: true, website: "" }).success).toBe(true);
  });

  test("accepts trusted image hosts and rejects lookalikes and invalid prefixes", () => {
    expect(trustedImage("https://media.dev.to/article.png")).toBeTruthy();
    expect(trustedImage("https://media.dev.to.external.example/article.png")).toBeNull();
    expect(trustedImage("https://res.cloudinary.com/other/image/upload/a.png")).toBeNull();
  });
});

const schedule = {
  edition: 2026,
  registrationOpensAt: "2026-12-08T00:00:00Z",
  registrationClosesAt: "2026-12-21T23:59:00Z",
  revealAt: "2026-12-23T18:00:00Z",
};

describe("event timing", () => {
  test("applies inclusive opening and exclusive closing on the server clock", () => {
    expect(eventState(schedule, Date.parse(schedule.registrationOpensAt) - 1)).toBe("upcoming");
    expect(eventState(schedule, Date.parse(schedule.registrationOpensAt))).toBe("registration_open");
    expect(eventState(schedule, Date.parse(schedule.registrationClosesAt) - 1)).toBe("registration_open");
    expect(eventState(schedule, Date.parse(schedule.registrationClosesAt))).toBe("registration_closed");
    expect(eventState(schedule, Date.parse(schedule.revealAt))).toBe("revealed");
  });

  test("requires both reveal time and matching completion", () => {
    const reveal = Date.parse(schedule.revealAt);
    expect(giftStatus(schedule, reveal - 1, true)).toBe("wrapped");
    expect(giftStatus(schedule, reveal, false)).toBe("pending");
    expect(giftStatus(schedule, reveal, true)).toBe("ready");
    expect(countdownParts(90_061_000)).toEqual([1, 1, 1, 1]);
    expect(countdownParts(-1000)).toEqual([0, 0, 0, 0]);
  });
});

describe("matching", () => {
  test.each([0, 1])("does not match %i participants", (size) => {
    expect(generateMatches(Array.from({ length: size }, (_, index) => String(index)))).toEqual([]);
  });

  test.each([2, 3, 10, 101, 1000])("creates one valid circle for %i participants", (size) => {
    const ids = Array.from({ length: size }, (_, index) => String(index));
    const before = [...ids];
    const matches = generateMatches(ids);
    expect(matches).toHaveLength(size);
    expect(new Set(matches.map(({ gift }) => gift))).toEqual(new Set(ids));
    expect(matches.every(({ gift, recipient }) => gift !== recipient)).toBe(true);
    expect(() => validateMatches(ids, matches)).not.toThrow();
    expect(ids).toEqual(before);
  });

  test("rejects disjoint cycles, self matches and duplicate inputs", () => {
    expect(() => generateMatches(["a", "a"])).toThrow();
    expect(() => validateMatches(["a", "b"], [{ recipient: "a", gift: "a" }, { recipient: "b", gift: "b" }])).toThrow();
    expect(() => validateMatches(["a", "b", "c", "d"], [
      { recipient: "a", gift: "b" }, { recipient: "b", gift: "a" },
      { recipient: "c", gift: "d" }, { recipient: "d", gift: "c" },
    ])).toThrow("complete cycle");
  });
});

describe("calendar and sharing", () => {
  test("generates a UTC .ics reminder, with CRLF and RFC 5545 folding", () => {
    const link = "https://example.test/gift/" + "a".repeat(80);
    const content = calendarEvent(schedule.revealAt, link, new Date(schedule.registrationOpensAt));
    const lines = content.split("\r\n");
    expect(lines.every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
    expect(lines).toContain("DTSTART:20261223T180000Z");
    expect(lines).toContain("SUMMARY:Unwrap your DEV gift");
    expect(content.replaceAll("\r\n ", "")).toContain(`URL:${link}`);
    expect(content.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  test("uses campaign messaging, the gifted article and safely encoded platform URLs", () => {
    expect(participationCaption(true)).toContain("Join me!");
    expect(participationCaption(false)).not.toContain("Join me!");
    const caption = revealCaption({ title: "Functions & trees #1", username: "teal" });
    expect(caption).toContain("@teal gifted me");
    expect(caption).toContain("#DEVGiftExchange");
    const article = "https://dev.to/teal/functions";
    const links = socialLinks(caption, article);
    expect(new URL(links.X).searchParams.get("text")).toBe(caption);
    expect(new URL(links.LinkedIn).searchParams.get("url")).toBe(article);
    expect(new URL(links.Bluesky).searchParams.get("text")).toContain(article);
  });
});
