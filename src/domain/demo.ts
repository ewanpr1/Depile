// Données de démo, datées par rapport à « maintenant » pour que les stats aient toujours du sens.
import { toIsoDay } from './dates';
import type { AppType, Desire } from './types';
import type { Repo } from '../db/repo';

type DemoGame = [
  name: string,
  players: [number, number],
  time: [number, number],
  types: AppType[],
  fav: boolean,
  playsDaysAgo: number[],
];

const GAMES: DemoGame[] = [
  [
    'Azul',
    [2, 4],
    [30, 45],
    ['Abstrait', 'Familial'],
    true,
    [2, 9, 21, 40, 47, 75, 80, 110, 130, 140, 170, 190],
  ],
  ['Codenames', [2, 8], [15, 15], ['Ambiance', 'Party'], false, [1, 5, 12, 26, 60, 95, 150, 200, 260]],
  ['Pandemic', [2, 4], [45, 45], ['Coopératif', 'Stratégie'], true, [6, 18, 70, 120, 300]],
  ['Skull', [3, 6], [15, 15], ['Ambiance', 'Party'], false, [14, 88, 160, 220]],
  ['Splendor', [2, 4], [30, 30], ['Stratégie', 'Familial'], false, [33, 61, 90, 125, 180, 240, 330, 400]],
  ['Dixit', [3, 8], [30, 30], ['Ambiance', 'Familial'], true, [213, 400]],
  ['Carcassonne', [2, 5], [30, 45], ['Familial', 'Stratégie'], false, [380, 500]],
  ['Les Aventuriers du Rail', [2, 5], [30, 60], ['Familial'], false, [55, 100]],
  ['Mysterium', [2, 7], [42, 42], ['Coopératif', 'Enquête'], false, [150]],
  ['Dominion', [2, 4], [30, 30], ['Deckbuilding', 'Stratégie'], false, [25, 230]],
  ['Jaipur', [2, 2], [30, 30], ['Familial'], true, [3, 4, 29, 45]],
  ['Terraforming Mars', [1, 5], [120, 120], ['Stratégie'], false, []],
  ['Hanabi', [2, 5], [25, 25], ['Coopératif'], false, []],
];

const WISHES: [string, [number, number], [number, number], AppType[], Desire][] = [
  ['Cascadia', [1, 4], [30, 45], ['Familial'], 3],
  ['Dune : Imperium', [1, 4], [60, 120], ['Stratégie', 'Deckbuilding'], 3],
  ['Just One', [3, 7], [20, 20], ['Party', 'Coopératif'], 1],
];

/** Ajoute les jeux, parties et souhaits de démo. Renvoie le nombre de jeux créés. */
export async function loadDemo(repo: Repo, now = new Date()): Promise<number> {
  const day = (ago: number) => toIsoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago));
  let created = 0;
  for (const [i, [name, [minP, maxP], [minT, maxT], types, favorite, plays]] of GAMES.entries()) {
    const res = await repo.addGame({
      name,
      minPlayers: minP,
      maxPlayers: maxP,
      minTime: minT,
      maxTime: maxT,
      types,
      bggCategories: [],
      bggMechanics: [],
      favorite,
      source: 'manual',
      // Ajoutés à des dates échelonnées, pour que le tri « Récents » ait un sens.
      addedAt: new Date(now.getTime() - (GAMES.length - i) * 86_400_000 * 20).toISOString(),
    });
    if (!res.created) continue;
    created++;
    for (const ago of plays) await repo.addPlay(res.id, day(ago));
  }
  for (const [name, [minP, maxP], [minT, maxT], types, desire] of WISHES) {
    await repo.addWish({
      name,
      minPlayers: minP,
      maxPlayers: maxP,
      minTime: minT,
      maxTime: maxT,
      types,
      desire,
    });
  }
  return created;
}
