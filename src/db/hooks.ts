import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Game, Play, WishItem } from '../domain/types';

// Requêtes « vivantes » : l'écran se met à jour dès que la base change.
// `undefined` = chargement en cours.

export const useGames = (): Game[] | undefined => useLiveQuery(() => db.games.toArray(), []);
export const usePlays = (): Play[] | undefined => useLiveQuery(() => db.plays.toArray(), []);
export const useWishes = (): WishItem[] | undefined => useLiveQuery(() => db.wish.toArray(), []);

/** `null` si le jeu n'existe pas. */
export const useGame = (id: number): Game | null | undefined =>
  useLiveQuery(() => db.games.get(id).then((g) => g ?? null), [id]);
export const useGamePlays = (id: number): Play[] | undefined =>
  useLiveQuery(() => db.plays.where('gameId').equals(id).toArray(), [id]);
