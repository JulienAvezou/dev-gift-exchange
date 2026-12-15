import { ImageResponse } from "next/og";
import { noStore } from "./errors";
import { trustedImage } from "./media";
import type { Article, Participant, PublicEvent } from "./model";
import { appOrigin, hashtag, siteName } from "./site";

const width = 1200;
const height = 630;

interface SocialImageData {
  kind: "landing" | "participation" | "reveal";
  event?: PublicEvent;
  participant?: Participant;
  gift?: Article;
}

function clip(value: string, length: number) {
  const characters = Array.from(value);
  return characters.length > length ? characters.slice(0, length - 1).join("") + "…" : value;
}

async function fetchImage(value?: string | null) {
  const url = trustedImage(value);
  if (!url) return null;
  try {
    const response = await fetch(url, {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(1800),
      headers: { Accept: "image/png,image/jpeg" },
    });
    const mime = response.headers.get("content-type")?.split(";")[0];
    const limit = 1_000_000;
    if (!response.ok || (mime !== "image/jpeg" && mime !== "image/png") ||
      Number(response.headers.get("content-length")) > limit || !response.body) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(part.value);
    }
    const image = Buffer.concat(chunks);
    const png = image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = image[0] === 255 && image[1] === 216;
    if ((mime === "image/png" && !png) || (mime === "image/jpeg" && !jpeg)) return null;
    return `data:${mime};base64,${image.toString("base64")}`;
  } catch {
    return null;
  }
}

function GiftArt({ open }: { open: boolean }) {
  return <svg width="320" height="280" viewBox="0 0 320 280" fill="none">
    <circle cx="160" cy="139" r="115" fill="#E1E4FF" />
    <circle cx="160" cy="139" r="128" stroke="#A4ACF8" strokeWidth="2" strokeDasharray="4 8" />
    <path d="M45 75v27m-13-14h26m224 72v22m-11-11h22" stroke="#484FE2" strokeWidth="3" strokeLinecap="round" />
    <path d="m246 47 7 15 16 4-16 6-7 16-5-16-15-6 15-4z" fill="#FFCD60" stroke="#171941" strokeWidth="2.5" />
    <ellipse cx="160" cy="240" rx="94" ry="14" fill="#C9CDFB" />
    {open && <>
      <rect x="127" y="37" width="83" height="128" rx="11" transform="rotate(12 127 37)" fill="#FFFCF1" stroke="#171941" strokeWidth="3" />
      <path d="m134 67 54 12-7 35-54-12z" fill="#FFD369" />
      <path d="m127 115 51 11m-53-2 37 8" stroke="#7D81D5" strokeWidth="3" strokeLinecap="round" />
    </>}
    <path d="m78 154 82-36 83 36-83 37z" fill="#514ACB" stroke="#191745" strokeWidth="3" />
    <path d="m78 154 82 37 83-37v59l-83 38-82-38z" fill="#8577F8" stroke="#191745" strokeWidth="3" />
    <path d="m160 191 83-37v59l-83 38z" fill="#5049D8" stroke="#191745" strokeWidth="3" />
    <path d="m108 168 18 8v60l-18-8zm86 7 18-8v60l-18 8z" fill="#FFCE61" stroke="#191745" strokeWidth="2.5" />
    {!open ? <>
      <path d="m69 147 90-38 91 38v25l-90 41-91-41z" fill="#A098FF" stroke="#191745" strokeWidth="3" />
      <path d="m69 147 91 39 90-39v25l-90 41-91-41z" fill="#766AF5" stroke="#191745" strokeWidth="3" />
      <path d="m104 133 18-8 91 39v25l-18 8v-25zm-1 29 91-38 18 7-91 39v25l-18-8z" fill="#FFCE61" stroke="#191745" strokeWidth="2.5" />
      <path d="M160 152c-20-3-44-15-33-28 8-9 24 2 33 22 9-20 26-31 33-22 10 13-13 25-33 28Z" fill="#FFDF83" stroke="#191745" strokeWidth="3" />
    </> : <path d="m216 61 31-13 42 24-32 14-41-25z" fill="#9487FE" stroke="#191745" strokeWidth="3" />}
  </svg>;
}

function render(data: SocialImageData, avatar: string | null, cover: string | null) {
  const { event, participant, gift, kind } = data;
  const revealed = kind === "reveal";
  const personal = Boolean(participant);
  const background = revealed ? "#FFF5D8" : "#EFF0FF";
  const primary = revealed ? (gift ? "I unwrapped a new perspective!" : "I joined The DEV Gift Exchange!") :
    personal ? "I’m gifting knowledge this festive season." : "Gift a post. Unwrap a new perspective.";
  const secondary = gift && participant
    ? `@${clip(participant.username, 25)} received a gift from @${clip(gift.username, 25)}.`
    : participant ? `@${clip(participant.username, 35)} has joined The DEV Gift Exchange.`
      : "A festive knowledge exchange for the DEV community.";
  const date = event && new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date(event.revealAt));
  const filename = kind === "landing" ? "dev-gift-exchange.png" : `dev-gift-${kind}.png`;

  return new ImageResponse(
    <div style={{ display: "flex", width, height, padding: "36px 54px", background, color: "#191941", flexDirection: "column", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid #C5C7E9", paddingBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", fontWeight: 700, fontSize: 27 }}>
          <span style={{ marginRight: 12, background: "#3B43D8", borderRadius: 7, color: "#fff", padding: "5px 9px", fontSize: 19 }}>DEV</span>
          {siteName}
        </div>
        {event && <span style={{ background: "#E0E4FF", color: "#3038AF", fontWeight: 700, padding: "6px 11px", borderRadius: 7, fontSize: 19 }}>{event.edition} Edition</span>}
      </div>
      <div style={{ display: "flex", alignItems: "center", flex: 1, gap: 26, minHeight: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 670, gap: 14 }}>
          <div style={{ display: "flex", fontSize: personal ? 66 : 77, fontWeight: 800, letterSpacing: -4, lineHeight: 1.02, color: "#2E36BB" }}>{primary}</div>
          <div style={{ display: "flex", alignItems: "center", fontSize: 24, fontWeight: 700, gap: 10 }}>
            {!revealed && participant && (avatar ?
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" src={avatar} width={42} height={42} style={{ borderRadius: 21, objectFit: "cover" }} />
              : <span style={{ background: "#DCE0FF", padding: "8px 9px", borderRadius: 19, fontSize: 17 }}>{participant.username.slice(0, 2).toUpperCase()}</span>)}
            {secondary}
          </div>
          {gift ? <div style={{ display: "flex", maxWidth: 640, fontSize: 27, lineHeight: 1.24, padding: "10px 15px", borderLeft: "5px solid #E6A72D", background: "#FFFDF4", borderRadius: 6, fontWeight: 700, overflow: "hidden", overflowWrap: "anywhere" }}>{clip(gift.title, 108)}</div>
            : personal && <div style={{ display: "flex", fontSize: 21, color: "#4D5075" }}>Gift a post. Unwrap a new perspective.</div>}
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative" }}>
          <GiftArt open={revealed} />
          {cover &&
            // eslint-disable-next-line @next/next/no-img-element
            <img alt="" src={cover} width={185} height={90} style={{ objectFit: "cover", border: "3px solid #191941", borderRadius: 10, position: "absolute", top: 40, left: 52, transform: "rotate(-8deg)" }} />}
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "2px solid #C5C7E9", paddingTop: 16, fontSize: 20, color: "#434561" }}>
        <span style={{ color: "#3038AF", fontWeight: 700 }}>{hashtag}</span>
        {date && !revealed && <span>Reveal {date} UTC</span>}
        <span>{new URL(appOrigin()).host}</span>
      </div>
    </div>,
    {
      width, height,
      headers: {
        ...noStore,
        ...(personal ? {} : { "Cache-Control": "public, max-age=3600" }),
        "Content-Disposition": `inline; filename="${filename}"`,
      },
    },
  );
}

export async function socialImage(data: SocialImageData) {
  const [avatar, cover] = await Promise.all([
    fetchImage(data.kind === "participation" ? data.participant?.avatar : null),
    fetchImage(data.kind === "reveal" ? data.gift?.cover : null),
  ]);
  const image = render(data, avatar, cover);
  if (!avatar && !cover) return image;
  try {
    const bytes = await image.arrayBuffer();
    return new Response(bytes, { headers: image.headers });
  } catch {
    return render(data, null, null);
  }
}
