export const imageHosts = {
  "media.dev.to": "/",
  "images.dev.to": "/",
  "dev-to-uploads.s3.amazonaws.com": "/",
  "thepracticaldev.s3.amazonaws.com": "/",
  "res.cloudinary.com": "/practicaldev/image/",
} as const;

export function trustedImage(value?: string | null): string | null {
  if (!value || value.length > 2500) return null;
  try {
    const url = new URL(value);
    const prefix = imageHosts[url.hostname as keyof typeof imageHosts];
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
      prefix && url.pathname.startsWith(prefix)) return url.href;
  } catch {
    return null;
  }
  return null;
}
