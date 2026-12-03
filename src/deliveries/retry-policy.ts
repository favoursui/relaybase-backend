export const MAX_ATTEMPTS = 5;
export const LEASE_MS = 60_000;

export function retryDelay(attempt: number): number {
  return Math.min(15_000 * 2 ** Math.max(0, attempt - 1), 15 * 60_000);
}

export function classifyResponse(status: number): 'SUCCEEDED' | 'RETRYING' | 'FAILED' {
  if (status >= 200 && status < 300) return 'SUCCEEDED';
  if (status === 408 || status === 425 || status === 429 || status >= 500) return 'RETRYING';
  return 'FAILED';
}
