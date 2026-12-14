// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { handle, RateLimiter, type Deps, type Env } from './handler';

const env: Env = {
  BGG_TOKEN: 'secret-token',
  ALLOWED_ORIGINS: 'https://moi.github.io, http://localhost:5173',
};
const ORIGIN = 'https://moi.github.io';

function memoryCache() {
  const store = new Map<string, Response>();
  return {
    store,
    match: vi.fn(async (r: RequestInfo | URL) =>
      store.get(String(r instanceof Request ? r.url : r))?.clone(),
    ),
    put: vi.fn(async (r: RequestInfo | URL, res: Response) => {
      store.set(String(r instanceof Request ? r.url : r), res);
    }),
  };
}

function setup(upstream: () => Response = () => new Response('<items/>', { status: 200 })) {
  const calls: Request[] = [];
  const cache = memoryCache();
  const deps: Deps = {
    fetch: vi.fn(async (r: Request) => {
      calls.push(r);
      return upstream();
    }),
    cache: cache as unknown as Deps['cache'],
    limiter: new RateLimiter(100),
  };
  const call = (path: string, init: RequestInit & { origin?: string | null } = {}) => {
    const headers = new Headers(init.headers);
    const origin = init.origin === undefined ? ORIGIN : init.origin;
    if (origin) headers.set('Origin', origin);
    headers.set('CF-Connecting-IP', '1.2.3.4');
    return handle(new Request(`https://proxy.example${path}`, { ...init, headers }), env, deps);
  };
  return { calls, cache, deps, call };
}

describe('proxy BGG', () => {
  it('ajoute le jeton côté serveur et appelle boardgamegeek.com sans www', async () => {
    const { calls, call } = setup();
    const res = await call('/xmlapi2/search?query=azul&type=boardgame');
    expect(res.status).toBe(200);
    expect(calls[0]!.url).toBe('https://boardgamegeek.com/xmlapi2/search?query=azul&type=boardgame');
    expect(calls[0]!.headers.get('Authorization')).toBe('Bearer secret-token');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });

  it('ne renvoie jamais le jeton au client', async () => {
    const { call } = setup();
    const res = await call('/xmlapi2/search?query=azul');
    const all = [...res.headers.entries()].join() + (await res.text());
    expect(all).not.toContain('secret-token');
  });

  it('refuse les origines inconnues et les requêtes sans origine', async () => {
    const { call, calls } = setup();
    expect((await call('/xmlapi2/search?query=a', { origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('/xmlapi2/search?query=a', { origin: null })).status).toBe(403);
    expect(calls).toHaveLength(0);
  });

  it('répond au préflight CORS', async () => {
    const { call } = setup();
    const res = await call('/xmlapi2/thing', { method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Methods')).toContain('GET');
  });

  it('n’autorise que search, thing, collection et plays, en GET', async () => {
    const { call, calls } = setup();
    expect((await call('/xmlapi2/user?name=x')).status).toBe(404);
    expect((await call('/xmlapi/boardgame/1')).status).toBe(404);
    expect((await call('/xmlapi2/thing?id=1', { method: 'POST' })).status).toBe(405);
    expect(calls).toHaveLength(0);
    for (const p of ['search?query=a', 'thing?id=1', 'collection?username=a', 'plays?username=a']) {
      expect((await call(`/xmlapi2/${p}`)).status).toBe(200);
    }
  });

  it('met /thing en cache 7 jours (clé normalisée), pas les autres', async () => {
    const { call, calls } = setup();
    expect((await call('/xmlapi2/thing?id=1&stats=1')).headers.get('X-Depile-Cache')).toBe('MISS');
    const hit = await call('/xmlapi2/thing?stats=1&id=1');
    expect(hit.headers.get('X-Depile-Cache')).toBe('HIT');
    expect(hit.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(await hit.text()).toBe('<items/>');
    expect(calls).toHaveLength(1);

    await call('/xmlapi2/collection?username=a');
    await call('/xmlapi2/collection?username=a');
    expect(calls).toHaveLength(3);
  });

  it('ne met pas en cache un 202/429/5xx et transmet Retry-After', async () => {
    const { call, cache } = setup(() => new Response('', { status: 429, headers: { 'Retry-After': '12' } }));
    const res = await call('/xmlapi2/thing?id=1');
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('12');
    expect(cache.put).not.toHaveBeenCalled();
  });

  it('transmet le 202 de /collection tel quel', async () => {
    const { call } = setup(() => new Response('<message>queued</message>', { status: 202 }));
    expect((await call('/xmlapi2/collection?username=a')).status).toBe(202);
  });

  it('limite le débit par IP', async () => {
    const { call, deps } = setup();
    deps.limiter = new RateLimiter(2);
    await call('/xmlapi2/search?query=a');
    await call('/xmlapi2/search?query=b');
    const res = await call('/xmlapi2/search?query=c');
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('fenêtre du limiteur réinitialisée après une minute', () => {
    let t = 0;
    const l = new RateLimiter(1, 60_000, () => t);
    expect(l.check('a')).toBe(0);
    expect(l.check('a')).toBe(60);
    t = 60_000;
    expect(l.check('a')).toBe(0);
  });

  it('BGG injoignable → 502', async () => {
    const { call, deps } = setup();
    deps.fetch = () => Promise.reject(new Error('down'));
    expect((await call('/xmlapi2/search?query=a')).status).toBe(502);
  });
});

describe('cache de recherche et limite', () => {
  it('met /search en cache, et les réponses en cache ne comptent pas dans la limite', async () => {
    const { call, calls, deps } = setup();
    deps.limiter = new RateLimiter(1);
    expect((await call('/xmlapi2/search?query=azul&type=boardgame')).status).toBe(200);
    for (let i = 0; i < 5; i++) {
      const res = await call('/xmlapi2/search?type=boardgame&query=azul');
      expect(res.status).toBe(200);
      expect(res.headers.get('X-Depile-Cache')).toBe('HIT');
    }
    expect(calls).toHaveLength(1);
    // Une nouvelle recherche, elle, part vers BGG et tombe sur la limite.
    expect((await call('/xmlapi2/search?query=dixit')).status).toBe(429);
  });
});
