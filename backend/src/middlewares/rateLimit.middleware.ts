import type { NextFunction, Request, Response } from "express";
import { fail } from "../utils/responses";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}

export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateLimitBucket>();
  const cleanupIntervalMs = Math.max(options.windowMs, 60_000);

  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, cleanupIntervalMs);

  // Do not keep the Node event loop alive on shutdown.
  timer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    if (options.max <= 0) return next();

    const now = Date.now();
    const key =
      options.keyGenerator?.(req) ??
      (req.ip || req.socket.remoteAddress || "unknown");

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, options.max - bucket.count);
    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    res.setHeader("RateLimit-Limit", String(options.max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSeconds));

    if (bucket.count > options.max) {
      res.setHeader("Retry-After", String(resetSeconds));
      return fail(
        res,
        429,
        options.message ?? "Too many requests. Please try again later.",
      );
    }

    return next();
  };
}
