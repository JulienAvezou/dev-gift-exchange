import { randomInt } from "node:crypto";

export interface Assignment {
  recipient: string;
  gift: string;
}

export function generateMatches(ids: readonly string[], random = randomInt): Assignment[] {
  if (ids.length < 2) return [];
  if (new Set(ids).size !== ids.length) throw new Error("Participant IDs must be unique.");
  const shuffled = [...ids];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const choice = random(index + 1);
    [shuffled[index], shuffled[choice]] = [shuffled[choice], shuffled[index]];
  }
  return shuffled.map((recipient, index) => ({
    recipient,
    gift: shuffled[(index + 1) % shuffled.length],
  }));
}

export function validateMatches(ids: readonly string[], assignments: readonly Assignment[]) {
  const members = new Set(ids);
  const gifts = new Map(assignments.map(({ recipient, gift }) => [recipient, gift]));
  if (ids.length < 2 || members.size !== ids.length || ids.length !== assignments.length || gifts.size !== ids.length ||
    new Set(gifts.values()).size !== ids.length ||
    assignments.some(({ recipient, gift }) => !members.has(recipient) || !members.has(gift) || recipient === gift)) {
    throw new Error("Invalid matching assignments.");
  }
  const visited = new Set<string>();
  let next = ids[0];
  while (!visited.has(next)) {
    visited.add(next);
    next = gifts.get(next)!;
  }
  if (visited.size !== ids.length) throw new Error("Assignments must form one complete cycle.");
}
