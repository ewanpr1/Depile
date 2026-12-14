// Point d'entrée Cloudflare Worker.
import { handle, RateLimiter, type Env } from './handler';

interface Ctx {
  waitUntil(p: Promise<unknown>): void;
}

let limiter: RateLimiter | undefined;

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    limiter ??= new RateLimiter(Number(env.RATE_LIMIT_PER_MIN) || 60);
    const cache = (globalThis.caches as unknown as { default: Cache }).default;
    return handle(req, env, {
      fetch: (r) => fetch(r),
      cache,
      limiter,
      waitUntil: (p) => ctx.waitUntil(p),
    });
  },
};
