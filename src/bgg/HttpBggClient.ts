import { parseCollection, parsePlays, parseSearch, parseThings } from './parse';
import { chunk, defaultSleep, fetchTextWithRetry, type RetryOptions } from './retry';
import type { BggClient, BggSearchResult, BggThing } from './types';

/** BGG accepte au plus 20 ids par requête /thing (doc BGG_XML_API2, vérifiée en déc. 2026). */
export const THING_BATCH = 20;
/** Pause entre deux requêtes successives d'un même import (BGG demande d'espacer les appels). */
export const PAUSE_BETWEEN_CALLS = 1500;

/**
 * Client qui passe par notre proxy (Cloudflare Worker). Le proxy ajoute le jeton BGG :
 * aucun secret ne transite par le front.
 */
export class HttpBggClient implements BggClient {
  readonly demo = false;

  constructor(
    private readonly baseUrl: string,
    private readonly retry: RetryOptions = {},
    private readonly sleep = defaultSleep,
  ) {}

  private get(path: string, params: Record<string, string>, signal?: AbortSignal, retry: RetryOptions = {}) {
    const url = new URL(`${this.baseUrl.replace(/\/$/, '')}/xmlapi2/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return fetchTextWithRetry(() => fetch(url, { signal }), { ...this.retry, ...retry, signal });
  }

  /** Résultats de recherche déjà obtenus pendant la session (évite de redemander à BGG). */
  private searchCache = new Map<string, BggSearchResult[]>();

  async search(query: string, signal?: AbortSignal) {
    const key = query.trim().toLowerCase();
    const hit = this.searchCache.get(key);
    if (hit) return hit;
    // Recherche interactive : un seul essai. En cas de 429, on affiche tout de suite le délai
    // plutôt que de réessayer en boucle (chaque essai compterait dans la limite de débit).
    const xml = await this.get('search', { query, type: 'boardgame' }, signal, { attempts: 1 });
    const results = parseSearch(xml);
    if (this.searchCache.size > 100) this.searchCache.clear();
    this.searchCache.set(key, results);
    return results;
  }

  async getThings(ids: number[], signal?: AbortSignal) {
    const out: BggThing[] = [];
    const batches = chunk([...new Set(ids)], THING_BATCH);
    for (const [i, batch] of batches.entries()) {
      if (i > 0) await this.sleep(PAUSE_BETWEEN_CALLS, signal);
      const xml = await this.get('thing', { id: batch.join(','), stats: '1' }, signal);
      out.push(...parseThings(xml));
    }
    return out;
  }

  async getCollection(username: string, signal?: AbortSignal) {
    // 202 = BGG prépare la collection : fetchTextWithRetry réessaie avec un backoff plus long.
    const xml = await fetchTextWithRetry(
      () => {
        const url = new URL(`${this.baseUrl.replace(/\/$/, '')}/xmlapi2/collection`);
        url.search = new URLSearchParams({
          username,
          subtype: 'boardgame',
          excludesubtype: 'boardgameexpansion',
          stats: '1',
        }).toString();
        return fetch(url, { signal });
      },
      { attempts: 7, baseDelay: 3000, maxDelay: 30_000, ...this.retry, signal },
    );
    return parseCollection(xml);
  }

  async getPlays(username: string, page = 1, signal?: AbortSignal) {
    const xml = await this.get('plays', { username, page: String(page) }, signal);
    return parsePlays(xml);
  }
}
