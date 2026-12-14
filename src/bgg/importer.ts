// Passage des données BGG vers notre base : le brut BGG est stocké à part, intact.
import { mapBggTypes } from '../config/typeMapping';
import type { NewGame, Repo } from '../db/repo';
import type { Desire, GameSource } from '../domain/types';
import type { BggClient, BggCollectionItem, BggThing } from './types';

type Ranges = {
  minPlayers?: number;
  maxPlayers?: number;
  minPlayTime?: number;
  maxPlayTime?: number;
  playingTime?: number;
};

/** Joueurs et durées, avec des valeurs de repli quand BGG ne les connaît pas. */
function ranges(r: Ranges) {
  const minPlayers = r.minPlayers ?? r.maxPlayers ?? 1;
  const minTime = r.minPlayTime ?? r.playingTime ?? r.maxPlayTime ?? 30;
  return {
    minPlayers,
    maxPlayers: Math.max(minPlayers, r.maxPlayers ?? minPlayers),
    minTime,
    maxTime: Math.max(minTime, r.maxPlayTime ?? r.playingTime ?? minTime),
  };
}

export function thingToGame(t: BggThing, source: GameSource = 'bgg'): NewGame {
  return {
    bggId: t.bggId,
    name: t.name,
    year: t.year,
    thumbnail: t.thumbnail,
    image: t.image,
    ...ranges(t),
    types: mapBggTypes(t),
    bggCategories: t.categories,
    bggMechanics: t.mechanics,
    source,
  };
}

/** Repli sans détails BGG (hors ligne, ou jeu absent de la réponse /thing). */
export function collectionItemToGame(i: BggCollectionItem, source: GameSource): NewGame {
  return {
    bggId: i.bggId,
    name: i.name,
    year: i.year,
    thumbnail: i.thumbnail,
    image: i.image,
    ...ranges(i),
    types: [],
    bggCategories: [],
    bggMechanics: [],
    source,
  };
}

/** Priorité BGG (1 = « Must have » … 5 = « Don't buy ») → niveau d'envie 1 à 3. */
export function desireFromPriority(p?: number): Desire {
  if (p == null) return 2;
  if (p <= 2) return 3;
  if (p === 3) return 2;
  return 1;
}

async function saveRaw(repo: Repo, things: BggThing[]) {
  const fetchedAt = new Date().toISOString();
  await repo.db.bggRaw.bulkPut(things.map((t) => ({ bggId: t.bggId, fetchedAt, xml: t.xml })));
}

export async function addThingAsGame(repo: Repo, t: BggThing) {
  await saveRaw(repo, [t]);
  return repo.addGame(thingToGame(t));
}

export async function addThingAsWish(repo: Repo, t: BggThing, desire: Desire) {
  await saveRaw(repo, [t]);
  const g = thingToGame(t);
  return repo.addWish({
    bggId: t.bggId,
    name: t.name,
    thumbnail: t.thumbnail,
    minPlayers: g.minPlayers,
    maxPlayers: g.maxPlayers,
    minTime: g.minTime,
    maxTime: g.maxTime,
    types: g.types,
    desire,
  });
}

export interface ImportReport {
  added: number;
  alreadyThere: number;
  wishes: number;
  /** Vrai si les détails BGG (types, images) n'ont pas pu être récupérés. */
  detailsMissing: boolean;
}

export type Progress = (step: string) => void;

/**
 * Importe une collection (API ou CSV) : jeux possédés → ludothèque, liste de souhaits → souhaits.
 * Dédoublonnage par bggId. Les détails sont complétés par /thing quand c'est possible.
 */
export async function importCollection(
  items: BggCollectionItem[],
  {
    repo,
    client,
    source,
    onProgress = () => {},
    signal,
  }: {
    repo: Repo;
    client: BggClient;
    source: 'bgg' | 'csv';
    onProgress?: Progress;
    signal?: AbortSignal;
  },
): Promise<ImportReport> {
  const owned = items.filter((i) => i.own);
  const wished = items.filter((i) => i.wishlist && !i.own);

  let things = new Map<number, BggThing>();
  let detailsMissing = false;
  const ids = [...owned, ...wished].map((i) => i.bggId);
  if (ids.length) {
    onProgress(`Récupération des détails de ${ids.length} jeux sur BGG…`);
    try {
      const list = await client.getThings(ids, signal);
      await saveRaw(repo, list);
      things = new Map(list.map((t) => [t.bggId, t]));
    } catch (e) {
      if (signal?.aborted) throw e;
      detailsMissing = true;
    }
    if (things.size < ids.length) detailsMissing = true;
  }

  onProgress('Rangement dans ta ludothèque…');
  let added = 0;
  let alreadyThere = 0;
  for (const i of owned) {
    const t = things.get(i.bggId);
    const game = t ? thingToGame(t, source) : collectionItemToGame(i, source);
    // Le nom de la collection peut être une version localisée choisie par l'utilisateur sur BGG.
    const res = await repo.addGame({ ...game, name: i.name || game.name });
    if (res.created) added++;
    else alreadyThere++;
  }

  let wishes = 0;
  for (const i of wished) {
    if (await repo.db.games.where('bggId').equals(i.bggId).count()) continue;
    const t = things.get(i.bggId);
    const g = t ? thingToGame(t, source) : collectionItemToGame(i, source);
    const res = await repo.addWish({
      bggId: i.bggId,
      name: i.name || g.name,
      thumbnail: g.thumbnail,
      minPlayers: g.minPlayers,
      maxPlayers: g.maxPlayers,
      minTime: g.minTime,
      maxTime: g.maxTime,
      types: g.types,
      desire: desireFromPriority(i.wishlistPriority),
    });
    if (res.created) wishes++;
  }

  return { added, alreadyThere, wishes, detailsMissing };
}
