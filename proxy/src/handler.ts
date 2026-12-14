// Logique du proxy, sans dépendance au runtime Cloudflare (testable avec Vitest).

export interface Env {
  /** Jeton BGG — secret Worker (`wrangler secret put BGG_TOKEN`), jamais dans le front. */
  BGG_TOKEN: string;
  /** Origine(s) autorisée(s), séparées par des virgules. Ex. : https://moi.github.io */
  ALLOWED_ORIGINS: string;
  /** Requêtes vers BGG par minute et par IP, hors cache (défaut 60). */
  RATE_LIMIT_PER_MIN?: string;
}

export interface Deps {
  fetch: (req: Request) => Promise<Response>;
  /** Cache HTTP (caches.default sur Cloudflare) ; absent = pas de cache. */
  cache?: Pick<Cache, 'match' | 'put'>;
  limiter: RateLimiter;
  /** Pour différer la mise en cache (ctx.waitUntil). */
  waitUntil?: (p: Promise<unknown>) => void;
}

export const BGG_ORIGIN = 'https://boardgamegeek.com';
export const ALLOWED_PATHS = ['/xmlapi2/search', '/xmlapi2/thing', '/xmlapi2/collection', '/xmlapi2/plays'];
export const THING_TTL = 7 * 24 * 3600; // 7 jours
export const SEARCH_TTL = 24 * 3600; // 1 jour
/** Durée de cache par chemin (les autres chemins ne sont jamais mis en cache). */
const CACHE_TTL: Record<string, number> = { '/xmlapi2/thing': THING_TTL, '/xmlapi2/search': SEARCH_TTL };

/** Limiteur à fenêtre fixe, par clé (IP). En mémoire de l'isolat : une protection de base, pas une garantie. */
export class RateLimiter {
  private hits = new Map<string, { windowStart: number; count: number }>();
  constructor(
    private readonly limit: number,
    private readonly windowMs = 60_000,
    private readonly now = () => Date.now(),
  ) {}
  /** Renvoie 0 si la requête passe, sinon le nombre de secondes à attendre. */
  check(key: string): number {
    const t = this.now();
    const h = this.hits.get(key);
    if (!h || t - h.windowStart >= this.windowMs) {
      this.hits.set(key, { windowStart: t, count: 1 });
      if (this.hits.size > 10_000) this.hits.clear();
      return 0;
    }
    if (h.count >= this.limit) return Math.ceil((h.windowStart + this.windowMs - t) / 1000);
    h.count++;
    return 0;
  }
}

function allowedOrigin(env: Env, origin: string | null): string | null {
  if (!origin) return null;
  const list = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/$/, ''));
  return list.includes(origin) ? origin : null;
}

function cors(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Expose-Headers': 'Retry-After',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const text = (status: number, body: string, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...headers } });

export async function handle(req: Request, env: Env, deps: Deps): Promise<Response> {
  const origin = allowedOrigin(env, req.headers.get('Origin'));
  // Pas d'origine autorisée = refus (le proxy ne sert que l'app).
  if (!origin) return text(403, 'Origine non autorisée');
  const h = cors(origin);

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'GET') return text(405, 'Méthode non autorisée', { ...h, Allow: 'GET, OPTIONS' });

  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (!ALLOWED_PATHS.includes(path)) return text(404, 'Chemin non autorisé', h);

  if (!env.BGG_TOKEN) return text(500, 'Jeton BGG non configuré', h);

  const target = new URL(path + url.search, BGG_ORIGIN);
  // Clé de cache sans origine ni jeton, paramètres triés.
  target.searchParams.sort();
  const ttl = CACHE_TTL[path];
  const cacheKey = new Request(target.toString());

  if (ttl && deps.cache) {
    const hit = await deps.cache.match(cacheKey);
    if (hit) return withHeaders(hit, { ...h, 'X-Depile-Cache': 'HIT' });
  }

  // La limite ne compte que les requêtes qui partent vraiment vers BGG (pas les réponses en cache).
  const ip = req.headers.get('CF-Connecting-IP') ?? 'inconnu';
  const wait = deps.limiter.check(ip);
  if (wait > 0) return text(429, 'Trop de requêtes', { ...h, 'Retry-After': String(wait) });

  let upstream: Response;
  try {
    upstream = await deps.fetch(
      new Request(target.toString(), {
        headers: {
          Authorization: `Bearer ${env.BGG_TOKEN}`,
          Accept: 'application/xml',
          'User-Agent': 'Depile-proxy/1.0',
        },
      }),
    );
  } catch {
    return text(502, 'BGG injoignable', h);
  }

  const body = await upstream.text();
  const out: Record<string, string> = {
    ...h,
    'Content-Type': upstream.headers.get('Content-Type') ?? 'text/xml; charset=utf-8',
  };
  const retryAfter = upstream.headers.get('Retry-After');
  if (retryAfter) out['Retry-After'] = retryAfter;

  // Seules les réponses complètes (200) de /thing et /search sont mises en cache ; 202/429/5xx jamais.
  if (ttl && upstream.status === 200 && deps.cache) {
    const toCache = new Response(body, {
      status: 200,
      headers: { 'Content-Type': out['Content-Type']!, 'Cache-Control': `public, max-age=${ttl}` },
    });
    const p = deps.cache.put(cacheKey, toCache);
    if (deps.waitUntil) deps.waitUntil(p);
    else await p;
  }

  return new Response(body, { status: upstream.status, headers: { ...out, 'X-Depile-Cache': 'MISS' } });
}

async function withHeaders(res: Response, extra: Record<string, string>) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(await res.text(), { status: res.status, headers });
}
