import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Rate limiting is backed by Upstash Redis so counters are shared across all
// serverless instances (an in-memory counter would leak on Vercel). If the
// Upstash env vars aren't set (e.g. local dev before setup), every check
// no-ops as "allowed" so the app still runs — see `enforceRateLimit`.

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

const redis = url && token ? new Redis({ url, token }) : null;

if (!redis && process.env.NODE_ENV === "production") {
  console.warn(
    "[rate-limit] UPSTASH_REDIS_REST_URL/TOKEN not set — rate limiting is DISABLED in production.",
  );
}

function makeLimiter(limiter: ReturnType<typeof Ratelimit.slidingWindow>, prefix: string) {
  if (!redis) return null;
  return new Ratelimit({ redis, limiter, prefix, analytics: false });
}

// Tiers, tuned for a low-traffic internal admin tool:
export const limiters = {
  // Auth / OAuth flow endpoints — harsh. Protects the sign-in + callback
  // paths from flooding and slows any probing of the allowlist gate.
  auth: makeLimiter(Ratelimit.slidingWindow(10, "1 m"), "rl:auth"),
  // Read endpoints — generous.
  read: makeLimiter(Ratelimit.slidingWindow(60, "1 m"), "rl:read"),
  // Mutations (create/update/delete) — moderate.
  write: makeLimiter(Ratelimit.slidingWindow(20, "1 m"), "rl:write"),
  // Image uploads — tight (each hits Cloudinary and moves bytes), but room
  // for filling a journey's photo gallery (up to 30) in one sitting.
  upload: makeLimiter(Ratelimit.slidingWindow(40, "10 m"), "rl:upload"),
};

export type LimiterKind = keyof typeof limiters;

// Best-effort client IP. Next removed request.ip; on Vercel/most proxies the
// real client is the first entry of x-forwarded-for.
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

// Returns a 429 Response if the caller is over the limit, otherwise null.
// `identifier` should be a stable per-caller key (user id when known, else IP).
export async function enforceRateLimit(
  kind: LimiterKind,
  identifier: string,
): Promise<Response | null> {
  const limiter = limiters[kind];
  if (!limiter) return null; // Upstash not configured — fail open.

  const { success, limit, remaining, reset } = await limiter.limit(identifier);
  if (success) return null;

  const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  return new Response(
    JSON.stringify({ error: "Too many requests. Please slow down." }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
        "RateLimit-Limit": String(limit),
        "RateLimit-Remaining": String(remaining),
        "RateLimit-Reset": String(Math.ceil(reset / 1000)),
      },
    },
  );
}
