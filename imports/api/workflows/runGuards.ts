const recentRequests = new Map<string, number>();
const TTL_MS = 5 * 60 * 1000; // 5 minutes

function now() {
  return Date.now();
}

export function isDuplicateRequest(requestId?: string): boolean {
  if (!requestId) return false;

  const cutoff = now() - TTL_MS;
  // cleanup stale entries
  for (const [key, ts] of recentRequests.entries()) {
    if (ts < cutoff) recentRequests.delete(key);
  }

  const seenAt = recentRequests.get(requestId);
  if (seenAt && seenAt >= cutoff) {
    return true;
  }

  recentRequests.set(requestId, now());
  return false;
}

