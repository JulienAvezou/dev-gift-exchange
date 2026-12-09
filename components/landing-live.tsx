"use client";

import { ArrowDown, ArrowRight, CalendarDays, Gift, Sparkles, Users } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { nextMilestone } from "@/lib/event";
import type { PublicEvent, PublicStats } from "@/lib/model";
import { ParticipationForm, ParticipantLookup } from "./forms";
import { InvitationActions } from "./share";
import { Countdown, DateLabel } from "./time";

const copy = {
  upcoming: {
    title: "The exchange is almost here",
    message: "Get an article ready to share when registration opens.",
  },
  registration_open: {
    title: "Join the exchange",
    message: "Pick a post you wrote on DEV. Give someone a good read.",
  },
  registration_closed: {
    title: "The gifts are wrapped!",
    message: "Registrations are now closed. If you’ve already joined the exchange, come back on reveal day to discover your gift.",
  },
  revealed: {
    title: "It’s time to unwrap!",
    message: "Developers across the community are discovering new perspectives. Find your reveal page to open your gift.",
  },
};

function Counter({ count, state }: { count: number | null; state?: PublicEvent["state"] }) {
  return <p className="counter">
    <Users size={17} aria-hidden="true" />
    <span>{count === null ? "Participant count temporarily unavailable." : count === 0 ?
      (state === "registration_open" ? "Be the first to join the exchange." : "No participants have joined this edition.") :
      count === 1 ? <><strong>1 developer</strong> joined this festive exchange.</> :
      <><strong>{count.toLocaleString("en-US")} developers</strong>{state === "revealed" ? " joined this festive exchange." : " are exchanging knowledge this festive season."}</>}</span>
  </p>;
}

function Timeline({ event, refresh }: { event?: PublicEvent; refresh: () => void }) {
  const milestone = event && nextMilestone(event);
  return <section className="panel timeline" aria-labelledby="timeline-heading">
    <div className="panel-heading">
      <div><p className="eyebrow">The timeline</p><h2 id="timeline-heading">Mark your calendar</h2></div>
      <span className="panel-icon"><CalendarDays size={21} aria-hidden="true" /></span>
    </div>
    {event ? <>
      <dl className="date-rows">
        <div className="date-row"><dt>Registration closes</dt><dd><strong><DateLabel iso={event.registrationClosesAt} /></strong></dd></div>
        <div className="date-row"><dt>Gift reveal</dt><dd><strong><DateLabel iso={event.revealAt} /></strong></dd></div>
      </dl>
      <p className="official">Official reveal <DateLabel iso={event.revealAt} official /></p>
      <div className="timer-block">
        {milestone ? <><p className="eyebrow">{milestone.label}</p><Countdown target={milestone.at} serverNow={event.serverNow} onElapsed={refresh} /></>
          : <p className="eyebrow">The reveal is live</p>}
      </div>
    </> : <p className="official">The exchange schedule is temporarily unavailable.</p>}
  </section>;
}

export function LandingLive({ initial, origin, steps, rules }: {
  initial: PublicStats | null;
  origin: string;
  steps: ReactNode;
  rules: ReactNode;
}) {
  const [stats, setStats] = useState(initial);
  const state = stats?.event.state;
  const open = state === "registration_open";
  const entry = state === "revealed" && stats?.participantCount === 0
    ? { title: "This edition has ended", message: "Thanks for stopping by The DEV Gift Exchange." }
    : state ? copy[state] : { title: "Join the exchange", message: "Registration is temporarily unavailable. Please check back shortly." };

  const refresh = useCallback(() => {
    void (async () => {
      try {
        const response = await fetch("/api/stats", { cache: "no-store" });
        if (!response.ok) return;
        const { participantCount, ...event }: PublicEvent & { participantCount: number | null } = await response.json();
        setStats((previous) => !previous || Date.parse(previous.event.serverNow) <= Date.parse(event.serverNow)
          ? { event, participantCount } : previous);
      } catch { /* The last confirmed schedule is retained until the next refresh. */ }
    })();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("pageshow", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("pageshow", refresh); };
  }, [refresh]);

  return <>
    <section className="hero">
      <div className="shell hero-inner">
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={14} aria-hidden="true" /> One developer. One post. One surprise.</p>
          <h1>Gift a post.{" "}<span>Unwrap a new perspective.</span></h1>
          <p className="hero-intro">A festive knowledge exchange for the DEV community. Share something you’ve written, discover something new, and celebrate the knowledge that brings us together.</p>
          <div className="hero-actions">
            <a className="btn btn-primary" href={open || !state || state === "upcoming" ? "#participate" : "#find-my-gift"}>
              {open || !state || state === "upcoming" ? "Join the exchange" : "Find my reveal page"} <ArrowRight size={16} />
            </a>
            <a className="ghost-link" href="#how-it-works">How it works <ArrowDown size={15} /></a>
          </div>
          <Counter count={stats?.participantCount ?? null} state={state} />
        </div>
        <Image className="hero-illustration" src="/illustrations/gift.svg" width={560} height={465}
          alt="A ribbon-wrapped gift with two illustrated articles tucked inside" preload />
      </div>
    </section>
    <div className="shell">
      <div className="participation-grid">
        <section className="panel" id="participate" aria-labelledby="participate-heading">
          <div className="panel-heading">
            <span className="panel-icon"><Gift size={22} aria-hidden="true" /></span>
            <h2 id="participate-heading">{entry.title}</h2>
          </div>
          <p className="panel-desc">{entry.message}</p>
          {open && <ParticipationForm onWindowChanged={refresh} />}
          {(state === "registration_closed" || state === "revealed") && <div className="hero-actions">
            <a className="btn btn-primary" href="#find-my-gift">Find my reveal page <ArrowRight size={16} /></a>
          </div>}
          {!state && <div className="hero-actions"><button className="btn btn-outline" type="button" onClick={refresh}>Retry</button></div>}
        </section>
        <Timeline event={stats?.event} refresh={refresh} />
      </div>
      {steps}
      <div className="details-grid">
        {rules}
        <section className="panel lookup-target" id="find-my-gift" aria-labelledby="lookup-heading">
          <h2 id="lookup-heading">Find your reveal page</h2>
          <p className="panel-desc">Already joined? Find your public reveal page using your DEV username.</p>
          <ParticipantLookup />
          <InvitationActions open={open} url={origin} />
        </section>
      </div>
    </div>
  </>;
}
