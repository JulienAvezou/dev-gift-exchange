"use client";

import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { countdownParts } from "@/lib/event";

const subscribe = () => () => {};
const labels = ["Days", "Hours", "Minutes", "Seconds"];

export function DateLabel({ iso, official = false }: { iso: string; official?: boolean }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const date = new Date(iso);
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    ...(official || !mounted ? { timeZone: "UTC" } : {}),
    ...(official ? { hourCycle: "h23" } : {}),
    timeZoneName: "short",
  }).format(date);
  return <time dateTime={iso}>{formatted}</time>;
}

export function Countdown({ target, serverNow, onElapsed }: {
  target: string;
  serverNow: string;
  onElapsed?: () => void;
}) {
  const duration = Math.max(0, Date.parse(target) - Date.parse(serverNow));
  const sample = target + serverNow;
  const [tick, setTick] = useState({ sample, remaining: duration });
  const elapsed = useEffectEvent(() => onElapsed?.());

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const remaining = duration - (performance.now() - start);
      setTick({ sample, remaining });
      if (remaining <= 0) {
        window.clearInterval(timer);
        elapsed();
      }
    }, Math.min(500, Math.max(20, duration)));
    return () => window.clearInterval(timer);
  }, [sample, duration]);

  const parts = countdownParts(tick.sample === sample ? tick.remaining : duration);
  return <div className="timer" role="timer" aria-live="off" aria-label={parts.map((value, index) => `${value} ${labels[index].toLowerCase()}`).join(", ")}>
    {parts.map((value, index) => <div className="timer-part" key={labels[index]} aria-hidden="true">
      <strong>{String(value).padStart(2, "0")}</strong>
      <span>{labels[index]}</span>
    </div>)}
  </div>;
}
