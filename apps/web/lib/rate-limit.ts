import { jsonError } from "@/lib/http";
import { getRedis } from "@/lib/redis";

/**
 * Fixed-window counter in Redis. Returns a 429 response when the limit is
 * exceeded, otherwise null. Fails open when Redis is unreachable so endpoints
 * without a hard Redis dependency keep working; endpoints that also enqueue to
 * Redis fail cleanly at enqueue time.
 */
export async function rateLimit(
  bucket: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
  message = "Too many requests.",
) {
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const key = `ratelimit:${bucket}:${identifier}:${window}`;

  try {
    const redis = await getRedis();
    const [count] = await redis
      .multi()
      .incr(key)
      .expire(key, windowSeconds + 1)
      .exec();
    if (Number(count) <= limit) return null;

    const retryAfter = Math.max(
      1,
      (window + 1) * windowSeconds - Math.floor(Date.now() / 1000),
    );
    return jsonError(`${message} Try again in ${retryAfter}s.`, 429, {
      "Retry-After": String(retryAfter),
    });
  } catch (error) {
    console.error("Rate limit check failed, failing open:", error);
    return null;
  }
}
