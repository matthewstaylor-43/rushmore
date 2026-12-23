// Best-effort in-memory rate limit (per serverless instance).
// Enough to blunt casual spam/flooding before public launch;
// swap for a shared store (Upstash etc.) if traffic ever demands it.
const buckets = new Map();

export function rateLimited(key, limit, windowMs = 60_000) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return true;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (!v.length || now - v[v.length - 1] >= windowMs) buckets.delete(k);
    }
  }
  return false;
}
