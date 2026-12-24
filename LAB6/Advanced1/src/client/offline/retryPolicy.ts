export const MAX_AUTOMATIC_RETRIES = 6;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;

/**
 * Delay before the next automatic attempt, or null once the limit is reached. The random
 * part keeps many clients from returning at the same moment after an outage.
 */
export function retryDelay(consecutiveFailures: number, random = Math.random()): number | null {
  if (consecutiveFailures > MAX_AUTOMATIC_RETRIES) return null;
  const delay = Math.min(BASE_DELAY_MS * 2 ** (consecutiveFailures - 1), MAX_DELAY_MS);
  return delay * (0.5 + random / 2);
}
