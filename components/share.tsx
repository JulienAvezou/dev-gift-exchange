"use client";

import { CalendarPlus, Check, Copy, Download, Link2, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { invitationMessage, socialLinks } from "@/lib/sharing";
import { siteName } from "@/lib/site";
import { SharePreview } from "./media";

const subscribe = () => () => {};

async function copyText(text: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* Try the selection-based clipboard below. */ }

  const previous = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;left:0;top:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    if (previous instanceof HTMLElement) previous.focus();
  }
}

export function CopyGroup({ items }: {
  items: { label: string; text: string; feedback: string; link?: boolean }[];
}) {
  const [result, setResult] = useState<{ label: string; feedback: string; manual?: string }>();
  return <>
    <div className="invitation-actions">
      {items.map((item) => <button className="btn btn-outline" key={item.label} type="button" onClick={async () => {
        const copied = await copyText(item.text);
        setResult({ label: item.label, feedback: copied ? item.feedback : "Select and copy the text below.", manual: copied ? undefined : item.text });
      }}>
        {result?.label === item.label && !result.manual ? <Check size={15} /> : item.link ? <Link2 size={15} /> : <Copy size={15} />}
        {item.label}
      </button>)}
    </div>
    {result && <p className="copy-status" role="status">{result.feedback}</p>}
    {result?.manual && <textarea className="field mt-2" rows={3} aria-label="Text to copy" value={result.manual} readOnly onFocus={(event) => event.target.select()} />}
  </>;
}

export function InvitationActions({ url, open }: { url: string; open: boolean }) {
  return <CopyGroup items={[
    { label: open ? "Copy invitation link" : "Copy exchange link", text: url, feedback: open ? "Invitation link copied!" : "Exchange link copied!", link: true },
    ...(open ? [{ label: "Copy invitation message", text: `${invitationMessage}\n${url}`, feedback: "Invitation message copied!" }] : []),
  ]} />;
}

export function CalendarButton({ slug }: { slug: string }) {
  return <a className="btn btn-outline" href={`/api/calendar/${encodeURIComponent(slug)}`} download="unwrap-your-dev-gift.ics"><CalendarPlus size={16} /> Add to calendar</a>;
}

export function ShareCard({ kind, slug, caption, url }: {
  kind: "participation" | "reveal";
  slug: string;
  caption: string;
  url: string;
}) {
  const path = `/api/share/${kind}/${encodeURIComponent(slug)}`;
  const links = socialLinks(caption, url);
  const [shareError, setShareError] = useState("");
  const supportsShare = useSyncExternalStore(subscribe, () => typeof navigator.share === "function", () => false);

  return <section className="panel share-grid" aria-labelledby={`share-${kind}`}>
    <SharePreview url={path} />
    <div>
      <h2 id={`share-${kind}`}>{kind === "participation" ? "Share your participation" : "Share what you unwrapped"}</h2>
      <p className="panel-desc">Download your card to attach it to a post with <strong>#DEVGiftExchange</strong>.</p>
      <div className="invitation-actions">
        <a href={path} className="btn btn-primary" download={`dev-gift-${kind}.png`}><Download size={16} /> Download {kind === "participation" ? "participation" : "reveal"} PNG</a>
        {supportsShare && <button className="btn btn-outline" type="button" onClick={async () => {
          setShareError("");
          try { await navigator.share({ title: siteName, text: caption, url }); }
          catch (error) {
            if (!(error instanceof DOMException && error.name === "AbortError")) setShareError("Sharing was unavailable. You can copy the caption instead.");
          }
        }}><Share2 size={15} /> Share</button>}
      </div>
      <CopyGroup items={[{ label: "Copy social caption", text: `${caption}\n\n${url}`, feedback: "Social caption copied!" }]} />
      {shareError && <p className="status-message" role="status">{shareError}</p>}
      <div className="social-links" aria-label="Social platforms">
        {Object.entries(links).map(([name, href]) => <a className="text-link" href={href} target="_blank" rel="noopener noreferrer" key={name}>{name}</a>)}
      </div>
    </div>
  </section>;
}
