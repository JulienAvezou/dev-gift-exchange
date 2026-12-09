import type { EventSchedule, EventState, GiftStatus } from "./model";

export function eventState(event: EventSchedule, now: number): EventState {
  if (now < Date.parse(event.registrationOpensAt)) return "upcoming";
  if (now < Date.parse(event.registrationClosesAt)) return "registration_open";
  if (now < Date.parse(event.revealAt)) return "registration_closed";
  return "revealed";
}

export function giftStatus(event: EventSchedule, now: number, matchComplete: boolean): GiftStatus {
  if (eventState(event, now) !== "revealed") return "wrapped";
  return matchComplete ? "ready" : "pending";
}

export function nextMilestone(event: EventSchedule & { state: EventState }) {
  switch (event.state) {
    case "upcoming": return { label: "Registration opens in", at: event.registrationOpensAt };
    case "registration_open": return { label: "Registration closes in", at: event.registrationClosesAt };
    case "registration_closed": return { label: "Gifts go live in", at: event.revealAt };
    case "revealed": return null;
  }
}

export function countdownParts(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
}
