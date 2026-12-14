// Parsing des réponses XML de l'API BGG XML2, avec DOMParser.
import {
  BggError,
  type BggCollectionItem,
  type BggPlaysPage,
  type BggSearchResult,
  type BggThing,
} from './types';

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) throw new BggError('bad-response');
  return doc;
}

const num = (v: string | null | undefined): number | undefined => {
  if (v == null || v.trim() === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
/** 0 signifie « inconnu » chez BGG pour les joueurs, durées et années. */
const pos = (v: string | null | undefined) => {
  const n = num(v);
  return n && n > 0 ? n : undefined;
};
const text = (el: Element | null | undefined) => el?.textContent?.trim() || undefined;
const valueOf = (parent: Element, tag: string) =>
  parent.querySelector(`:scope > ${tag}`)?.getAttribute('value');

/** Nom primaire, ou à défaut le premier nom. */
function primaryName(item: Element): string {
  const names = [...item.querySelectorAll(':scope > name')];
  const primary = names.find((n) => n.getAttribute('type') === 'primary') ?? names[0];
  return primary?.getAttribute('value') ?? text(primary) ?? '';
}

/** Lève une erreur si BGG a répondu par un message d'erreur (<errors> ou <error>). */
export function throwIfError(doc: Document) {
  const msg = doc.querySelector('errors error message, error > message')?.textContent ?? '';
  if (!doc.querySelector('errors, error')) return;
  if (/invalid username/i.test(msg)) throw new BggError('not-found');
  if (/rate limit/i.test(msg)) throw new BggError('rate-limit');
  throw new BggError('bad-response');
}

export function parseSearch(xml: string): BggSearchResult[] {
  const doc = parseXml(xml);
  throwIfError(doc);
  const seen = new Set<number>();
  const out: BggSearchResult[] = [];
  for (const item of doc.querySelectorAll('items > item')) {
    const bggId = num(item.getAttribute('id'));
    if (bggId == null || seen.has(bggId)) continue;
    seen.add(bggId);
    out.push({ bggId, name: primaryName(item), year: pos(valueOf(item, 'yearpublished')) });
  }
  return out;
}

export function parseThings(xml: string): BggThing[] {
  const doc = parseXml(xml);
  throwIfError(doc);
  const serializer = new XMLSerializer();
  return [...doc.querySelectorAll('items > item')].map((item) => {
    const links = (type: string) =>
      [...item.querySelectorAll(`:scope > link[type="${type}"]`)].map((l) => l.getAttribute('value') ?? '');
    return {
      bggId: Number(item.getAttribute('id')),
      name: primaryName(item),
      year: pos(valueOf(item, 'yearpublished')),
      thumbnail: text(item.querySelector(':scope > thumbnail')),
      image: text(item.querySelector(':scope > image')),
      minPlayers: pos(valueOf(item, 'minplayers')),
      maxPlayers: pos(valueOf(item, 'maxplayers')),
      minPlayTime: pos(valueOf(item, 'minplaytime')),
      maxPlayTime: pos(valueOf(item, 'maxplaytime')),
      playingTime: pos(valueOf(item, 'playingtime')),
      categories: links('boardgamecategory'),
      mechanics: links('boardgamemechanic'),
      subdomains: [...item.querySelectorAll('statistics ranks rank[type="family"]')].map(
        (r) => r.getAttribute('name') ?? '',
      ),
      xml: serializer.serializeToString(item),
    };
  });
}

/** Vrai si BGG répond « requête mise en file » (code 202 / <message>). */
export function isQueuedMessage(xml: string): boolean {
  return /<message>[\s\S]*(accepted|processed|try again)/i.test(xml);
}

export function parseCollection(xml: string): BggCollectionItem[] {
  const doc = parseXml(xml);
  throwIfError(doc);
  if (doc.documentElement.nodeName === 'message') throw new BggError('queued');
  return [...doc.querySelectorAll('items > item')].map((item) => {
    const status = item.querySelector(':scope > status');
    const stats = item.querySelector(':scope > stats');
    const flag = (name: string) => status?.getAttribute(name) === '1';
    return {
      bggId: Number(item.getAttribute('objectid')),
      name: text(item.querySelector(':scope > name')) ?? '',
      year: pos(text(item.querySelector(':scope > yearpublished'))),
      thumbnail: text(item.querySelector(':scope > thumbnail')),
      image: text(item.querySelector(':scope > image')),
      minPlayers: pos(stats?.getAttribute('minplayers')),
      maxPlayers: pos(stats?.getAttribute('maxplayers')),
      minPlayTime: pos(stats?.getAttribute('minplaytime')),
      maxPlayTime: pos(stats?.getAttribute('maxplaytime')),
      playingTime: pos(stats?.getAttribute('playingtime')),
      own: flag('own'),
      wishlist: flag('wishlist'),
      wishlistPriority: pos(status?.getAttribute('wishlistpriority')),
      numPlays: num(text(item.querySelector(':scope > numplays'))) ?? 0,
    };
  });
}

export function parsePlays(xml: string): BggPlaysPage {
  const doc = parseXml(xml);
  throwIfError(doc);
  const root = doc.documentElement;
  const plays = [...root.querySelectorAll(':scope > play')].flatMap((p) => {
    const item = p.querySelector(':scope > item');
    const date = p.getAttribute('date') ?? '';
    // BGG utilise 0000-00-00 pour une date inconnue : on ignore ces parties.
    if (!item || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000')) return [];
    return [
      {
        bggId: Number(item.getAttribute('objectid')),
        name: item.getAttribute('name') ?? '',
        date,
        quantity: Math.max(1, num(p.getAttribute('quantity')) ?? 1),
        comment: text(p.querySelector(':scope > comments')),
      },
    ];
  });
  return {
    total: num(root.getAttribute('total')) ?? plays.length,
    page: num(root.getAttribute('page')) ?? 1,
    plays,
  };
}
