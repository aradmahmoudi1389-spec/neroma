import { db } from "@/lib/db";

/**
 * Sliding-window rate limit backed by RateLimitEvent. The count and the insert run in one
 * transaction under a per-key advisory lock, so parallel requests for the same key are counted
 * one at a time and cannot all pass the limit.
 */

const WINDOW_RETENTION_MS = 25 * 60 * 60 * 1000;

export type RateResult = { allowed: true } | { allowed: false; retryAfterSec: number };

export async function consumeRate(key: string, windowMs: number, max: number): Promise<RateResult> {
  const now = Date.now();
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const since = new Date(now - windowMs);
      const hits = await tx.rateLimitEvent.findMany({
        where: { key, createdAt: { gt: since } },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
        take: max + 1,
      });
      if (hits.length >= max) {
        const oldest = hits[0].createdAt.getTime();
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false as const, retryAfterSec };
      }
      await tx.rateLimitEvent.create({ data: { key, createdAt: new Date(now) } });
      // Keep the table small for this key.
      await tx.rateLimitEvent.deleteMany({ where: { key, createdAt: { lt: new Date(now - WINDOW_RETENTION_MS) } } });
      return { allowed: true as const };
    },
    { timeout: 20_000, maxWait: 20_000 },
  );
}
