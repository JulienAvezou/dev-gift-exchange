import { z } from "zod";

const accountPattern = /^[a-z0-9_][a-z0-9_-]{0,63}$/i;
const revealPattern = /^[a-z0-9_][a-z0-9_-]{0,95}$/i;
const pathPattern = /^\/([a-z0-9_][a-z0-9_-]{0,63})\/([a-z0-9][a-z0-9_-]{0,255})\/?$/i;
export const accountName = z.string().trim().regex(accountPattern).transform((name) => name.toLowerCase());
export const revealName = z.string().trim().regex(revealPattern).transform((name) => name.toLowerCase());

export const devUrl = z.string().trim().max(2048).transform((value, context) => {
  const reject = () => {
    context.addIssue({ code: "custom", message: "Enter a public DEV article URL, like https://dev.to/username/my-article." });
    return z.NEVER;
  };
  try {
    const url = new URL(value);
    // Check the raw authority and path as well, since URL normalizes dot segments and port 443.
    const raw = /^https:\/\/dev\.to(\/[^?#]*)(?:[?#].*)?$/i.exec(value);
    const path = raw && pathPattern.exec(raw[1]);
    if (!path || url.origin !== "https://dev.to" || url.username || url.password) return reject();
    const namespace = path[1].toLowerCase();
    const slug = path[2];
    return { namespace, slug, url: `https://dev.to/${namespace}/${slug}` };
  } catch {
    return reject();
  }
});

export const participationInput = z.strictObject({
  url: devUrl,
  ownsArticle: z.literal(true, { error: "Confirm that you wrote the article before joining." }),
  website: z.string().max(0, { error: "Could not submit this entry." }).optional(),
});
