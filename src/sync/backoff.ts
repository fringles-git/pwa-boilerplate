const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;
const JITTER_FACTOR = 0.5;

/** Exponential backoff capped at MAX_BACKOFF_MS, with +/-50% jitter. */
export function calculateBackoff(attempt: number, random: () => number = Math.random): number {
  const delay = Math.min(INITIAL_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
  const jitter = delay * JITTER_FACTOR * (random() * 2 - 1);
  return Math.floor(delay + jitter);
}
