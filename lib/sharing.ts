import type { Article } from "./model";
import { hashtag } from "./site";

export const invitationMessage = "Join me in The DEV Gift Exchange! Gift one of your DEV articles and unwrap a new perspective from another developer this festive season.";

export function participationCaption(registrationOpen: boolean) {
  return registrationOpen
    ? `I'm gifting knowledge this festive season! I've joined The DEV Gift Exchange, where developers exchange articles and discover new perspectives. One developer. One post. One surprise. Join me!\n\n${hashtag}`
    : `I'm part of The DEV Gift Exchange, where developers share articles and discover new perspectives. One developer. One post. One surprise.\n\n${hashtag}`;
}

export function revealCaption(article: Pick<Article, "username" | "title">, alternative = false) {
  if (alternative) {
    return `I discovered a post by @${article.username} through The DEV Gift Exchange! 🎁\n\n${article.title}\n\n${hashtag}`;
  }
  return `I just unwrapped my gift from The DEV Gift Exchange! 🎁\n\n@${article.username} gifted me their article: ${article.title}\n\nA festive reminder that some of the best gifts are new perspectives.\n\n${hashtag}`;
}

export function socialLinks(text: string, url: string) {
  return {
    X: `https://twitter.com/intent/tweet?${new URLSearchParams({ text, url })}`,
    LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`,
    Bluesky: `https://bsky.app/intent/compose?${new URLSearchParams({ text: `${text}\n\n${url}` })}`,
  };
}
