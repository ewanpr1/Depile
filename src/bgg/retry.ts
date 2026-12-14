// Appels HTTP vers BGG avec backoff exponentiel plafonné.
import { BggError } from './types';

export interface RetryOptions {
  /** Nombre maximal de tentatives (première incluse). */
  attempts?: number;
  /** Délai de base en ms (doublé à chaque essai). */
  baseDelay?: number;
  /** Délai maximal entre deux essais, en ms. */
  maxDelay?: number;
  /** Injectable pour les tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  signal?: AbortSignal;
}

export const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), reject(signal.reason)), { once: true });
  });

/** Délai avant l'essai n° `attempt` (1 = premier réessai) : base × 2^(n-1), plafonné. */
export const backoffDelay = (attempt: number, base: number, max: number) =>
  Math.min(max, base * 2 ** (attempt - 1));

const RETRYABLE = new Set([202, 429, 500, 502, 503, 504]);

/**
 * Appelle `doFetch` et renvoie le texte de la réponse.
 * - 202 (collection mise en file par BGG), 429 (trop de requêtes) et 5xx : on réessaie avec backoff.
 * - 429 avec en-tête Retry-After : on respecte ce délai (plafonné).
 * - Après la dernière tentative : BggError explicite.
 */
export async function fetchTextWithRetry(
  doFetch: () => Promise<Response>,
  { attempts = 6, baseDelay = 2000, maxDelay = 30_000, sleep = defaultSleep, signal }: RetryOptions = {},
): Promise<string> {
  let last = 0;
  let lastRetryAfter: number | undefined;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    let res: Response;
    try {
      res = await doFetch();
    } catch (e) {
      if (signal?.aborted) throw e;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new BggError('offline');
      throw new BggError('network');
    }
    if (res.ok && res.status !== 202) return res.text();
    last = res.status;
    if (!RETRYABLE.has(res.status)) {
      if (res.status === 404) throw new BggError('not-found', 404);
      throw new BggError('bad-response', res.status);
    }
    const retryAfter = Number(res.headers.get('Retry-After'));
    lastRetryAfter = retryAfter > 0 ? Math.ceil(retryAfter) : undefined;
    if (attempt === attempts) break;
    const wait =
      res.status === 429 && retryAfter > 0
        ? Math.min(maxDelay, retryAfter * 1000)
        : backoffDelay(attempt, baseDelay, maxDelay);
    await sleep(wait, signal);
  }
  if (last === 202) throw new BggError('queued', 202);
  if (last === 429) throw new BggError('rate-limit', 429, lastRetryAfter);
  throw new BggError('unavailable', last);
}

/** Découpe une liste en lots. */
export function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
