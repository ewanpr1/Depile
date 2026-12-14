import thingsXml from './fixtures/things.xml?raw';
import searchXml from './fixtures/search.xml?raw';
import collectionXml from './fixtures/collection.xml?raw';
import playsXml from './fixtures/plays.xml?raw';
import { normalize } from '../domain/filters';
import { parseCollection, parsePlays, parseSearch, parseThings } from './parse';
import { defaultSleep } from './retry';
import { BggError, type BggClient } from './types';

/**
 * Client simulé : répond avec les fixtures, après une latence réaliste.
 * Utilisateur « demo » pour l'import de collection ; tout autre nom → utilisateur introuvable.
 */
export class MockBggClient implements BggClient {
  readonly demo = true;

  constructor(
    private readonly latency = 600,
    private readonly sleep = defaultSleep,
  ) {}

  private wait(signal?: AbortSignal) {
    return this.sleep(this.latency * (0.6 + Math.random() * 0.8), signal);
  }

  async search(query: string, signal?: AbortSignal) {
    await this.wait(signal);
    const q = normalize(query);
    const all = parseSearch(searchXml);
    // La vraie API cherche aussi dans les noms alternatifs : on les inclut ici.
    const doc = new DOMParser().parseFromString(searchXml, 'application/xml');
    const alt = new Map<number, string[]>();
    for (const item of doc.querySelectorAll('item')) {
      alt.set(
        Number(item.getAttribute('id')),
        [...item.querySelectorAll('name')].map((n) => normalize(n.getAttribute('value') ?? '')),
      );
    }
    return all.filter((r) => (alt.get(r.bggId) ?? [normalize(r.name)]).some((n) => n.includes(q)));
  }

  async getThings(ids: number[], signal?: AbortSignal) {
    await this.wait(signal);
    const wanted = new Set(ids);
    return parseThings(thingsXml).filter((t) => wanted.has(t.bggId));
  }

  async getCollection(username: string, signal?: AbortSignal) {
    await this.wait(signal);
    await this.wait(signal); // BGG met souvent un peu de temps à préparer une collection
    if (normalize(username) !== 'demo') throw new BggError('not-found');
    return parseCollection(collectionXml);
  }

  async getPlays(username: string, page = 1, signal?: AbortSignal) {
    await this.wait(signal);
    if (normalize(username) !== 'demo') throw new BggError('not-found');
    const all = parsePlays(playsXml);
    // Une seule page dans la fixture.
    return page === 1 ? all : { ...all, page, plays: [] };
  }
}
