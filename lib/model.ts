export type EventState = "upcoming" | "registration_open" | "registration_closed" | "revealed";

export interface EventSchedule {
  edition: number;
  registrationOpensAt: string;
  registrationClosesAt: string;
  revealAt: string;
}

export interface PublicEvent extends EventSchedule {
  serverNow: string;
  state: EventState;
}

export interface Participant {
  username: string;
  slug: string;
  avatar: string | null;
}

export interface Article {
  url: string;
  title: string;
  username: string;
  author: string | null;
  avatar: string | null;
  cover: string | null;
  tags: string[];
  readingTime: number | null;
}

export interface ValidatedArticle extends Article {
  articleId: number;
  userId: number;
}

export interface PublicStats {
  event: PublicEvent;
  participantCount: number | null;
}

export type GiftStatus = "wrapped" | "pending" | "ready";

export interface GiftSnapshot {
  event: PublicEvent;
  participant: Participant;
  status: GiftStatus;
  gift?: Article;
  articleRemoved?: boolean;
  alternativeArticle?: Article;
}
