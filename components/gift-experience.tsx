"use client";

import { ArrowUpRight, FileText, Gift, RefreshCw } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Article, GiftSnapshot } from "@/lib/model";
import { participationCaption, revealCaption } from "@/lib/sharing";
import { celebrate } from "./confetti";
import { Avatar, Cover } from "./media";
import { CalendarButton, CopyGroup, InvitationActions, ShareCard } from "./share";
import { Countdown, DateLabel } from "./time";

function ArticleCard({ article, alternative }: { article: Article; alternative?: boolean }) {
  return <article className="panel article-card">
    <Cover url={article.cover} />
    <div className="article-body">
      <div className="author">
        <Avatar url={article.avatar} username={article.username} />
        <div><strong>{article.author || `@${article.username}`}</strong><small>@{article.username}{article.readingTime ? ` · ${article.readingTime} min read` : ""}</small></div>
      </div>
      <h2>{article.title}</h2>
      {!!article.tags.length && <div className="tags">{article.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
      <div className="hero-actions">
        <a className="btn btn-primary" target="_blank" rel="noopener noreferrer" href={article.url}>
          <FileText size={16} /> {alternative ? "Read this post on DEV" : "Read my gift on DEV"} <ArrowUpRight size={15} />
        </a>
      </div>
    </div>
  </article>;
}

export function GiftExperience({ initial, origin, personalUrl }: {
  initial: GiftSnapshot;
  origin: string;
  personalUrl: string;
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [issue, setIssue] = useState("");
  const busy = useRef(false);
  const { event, participant, status, gift, articleRemoved, alternativeArticle } = snapshot;
  const readableArticle = articleRemoved ? alternativeArticle : gift;
  const open = event.state === "registration_open";
  const api = `/api/gift/${encodeURIComponent(participant.slug)}`;
  const memory = `dev-gift-unwrapped:${participant.slug}:${event.revealAt}`;

  const refresh = useCallback(async (manual = false) => {
    try {
      if (manual) setIssue("");
      const response = await fetch(`${api}?status`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const next: GiftSnapshot = await response.json();
      setSnapshot((previous) => Date.parse(next.event.serverNow) < Date.parse(previous.event.serverNow) ? previous :
        { ...next, ...(next.status === "ready" ? {
          gift: previous.gift, articleRemoved: previous.articleRemoved, alternativeArticle: previous.alternativeArticle,
        } : {}) });
    } catch {
      if (manual) setIssue("We couldn’t check your gift right now. Please try again.");
    }
  }, [api]);

  const unwrap = useCallback(async (animate: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setIssue("");
    try {
      const response = await fetch(`${api}?unwrap`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const next: GiftSnapshot = await response.json();
      setSnapshot(next);
      if (!next.gift) return;
      try { localStorage.setItem(memory, "1"); } catch { /* Unwrapping can continue without storage. */ }
      if (animate) {
        void celebrate();
        requestAnimationFrame(() => document.getElementById("unwrapped-heading")?.focus());
      }
    } catch {
      setIssue("We couldn’t unwrap your gift right now. Please try again.");
    } finally {
      setLoading(false);
      busy.current = false;
    }
  }, [api, memory]);

  useEffect(() => {
    const onFocus = () => { void refresh(); };
    if (gift) return;
    const poll = window.setInterval(onFocus, status === "pending" ? 15_000 : 60_000);
    window.addEventListener("focus", onFocus);
    return () => { window.clearInterval(poll); window.removeEventListener("focus", onFocus); };
  }, [gift, status, refresh]);

  useEffect(() => {
    if (status !== "ready" || gift) return;
    const timer = window.setTimeout(() => {
      try { if (localStorage.getItem(memory) === "1") void unwrap(false); } catch { /* The unwrap button remains available. */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [gift, status, memory, unwrap]);

  useEffect(() => {
    if (!open) return;
    const remaining = Date.parse(event.registrationClosesAt) - Date.parse(event.serverNow);
    const timer = window.setTimeout(() => void refresh(), Math.min(2_147_000_000, Math.max(100, remaining)));
    return () => window.clearTimeout(timer);
  }, [event.registrationClosesAt, event.serverNow, open, refresh]);

  const art = <Image className="personal-art" src={gift ? "/illustrations/unwrapped.svg" : "/illustrations/gift.svg"}
    width={gift ? 320 : 560} height={gift ? 240 : 465} alt="" />;
  return <>
    <section className="panel personal-hero">
      <div>
        <p className="eyebrow accent">Your gift · @{participant.username}</p>
        {gift ? <h1 id="unwrapped-heading" tabIndex={-1}>{articleRemoved ? "Meet your gifting developer" : "Your gift is here!"}</h1> :
          status === "ready" ? <h1>The wait is over.</h1> :
          status === "pending" ? <h1>Your gift is almost ready</h1> :
          <h1><span>@{participant.username},</span> your gift is waiting.</h1>}
        <p className="panel-desc">{gift ? (
          articleRemoved ? `You were matched with @${alternativeArticle?.username ?? gift.username}.` : "A fellow developer has gifted you a new perspective."
        ) :
          status === "ready" ? "Your gift is ready!" :
          status === "pending" ? "We’re putting the finishing touches on your gift. Check back shortly!" :
          "Somewhere in the DEV community, a new perspective is waiting for you."}</p>
        {status === "wrapped" && <>
          <Countdown target={event.revealAt} serverNow={event.serverNow} onElapsed={() => void refresh()} />
          <p className="official">Official reveal <DateLabel iso={event.revealAt} official /></p>
          <p className="official">Your local time <DateLabel iso={event.revealAt} /></p>
        </>}
        {!gift && <div className="hero-actions">
          {status === "pending" ? <button type="button" className="btn btn-primary" onClick={() => void refresh(true)}><RefreshCw size={16} /> Retry gift status</button>
            : <button type="button" className="btn btn-primary" disabled={status !== "ready" || loading}
              onClick={() => void unwrap(true)}><Gift size={17} /> {loading ? "Unwrapping…" : "Unwrap my gift"}</button>}
          {status === "wrapped" && <CalendarButton slug={participant.slug} />}
        </div>}
        {issue && <p className="status-message" role="alert">{issue}</p>}
      </div>
      {status === "ready" && !gift ? <button className="gift-art-button" type="button" aria-label="Open the wrapped gift" disabled={loading}
        onClick={() => void unwrap(true)}>{art}</button> : art}
    </section>
    {gift && articleRemoved && <section className="panel" aria-labelledby="unavailable-gift-heading">
      <h2 id="unavailable-gift-heading">Your original gift is unavailable</h2>
      <p className="panel-desc">The original article is no longer public on DEV. {alternativeArticle
        ? "Here’s another public post by the same author."
        : "You can explore the author’s profile for more reading."}</p>
      <div className="hero-actions">
        <a className="btn btn-outline" target="_blank" rel="noopener noreferrer"
          href={`https://dev.to/${encodeURIComponent(alternativeArticle?.username ?? gift.username)}`}>Visit the author on DEV <ArrowUpRight size={15} /></a>
      </div>
    </section>}
    {readableArticle && <>
      <ArticleCard article={readableArticle} alternative={articleRemoved} />
      <p className="community-note">Keep the spirit of giving alive. If you enjoyed the article, leave a reaction or a thoughtful comment on DEV to thank the author.</p>
      <ShareCard kind="reveal" slug={participant.slug} caption={revealCaption(readableArticle, articleRemoved)} url={readableArticle.url} />
    </>}
    {!gift && <ShareCard kind="participation" slug={participant.slug} caption={participationCaption(open)} url={origin} />}
    <section className="panel">
      <h2>Your reveal page</h2>
      <p className="panel-desc">This page is public. You can find it again using your DEV username.</p>
      <CopyGroup items={[{ label: "Copy reveal link", text: personalUrl, feedback: "Reveal link copied!", link: true }]} />
      <InvitationActions open={open} url={origin} />
    </section>
  </>;
}
