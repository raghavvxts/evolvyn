export function retryDelayMs(attempt: number, random = Math.random): number {
  if (!Number.isInteger(attempt) || attempt < 1)
    throw new Error("Attempt must be a positive integer");
  const jitter = random();
  if (jitter < 0 || jitter >= 1 || !Number.isFinite(jitter))
    throw new Error("Invalid jitter");
  return Math.floor(
    Math.min(3_600_000, 1000 * 2 ** Math.min(attempt - 1, 12)) *
      (0.5 + jitter * 0.5),
  );
}
