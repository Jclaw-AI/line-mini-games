// The rules both sides agree on: the client shows this score, the server awards it.
// Keep anything the server must check in a file like this one, free of DOM and Node APIs.

export const TARGET_MS = 10_000;

/** 1000 for a perfect stop, one point off per millisecond away, never below zero. */
export function scoreFor(elapsedMs: number): number {
  return Math.max(0, 1000 - Math.round(Math.abs(elapsedMs - TARGET_MS)));
}

export const coinsFor = (score: number): number => Math.floor(score / 100);
