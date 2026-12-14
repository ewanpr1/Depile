import { db as defaultDb, type DepileDB } from './db';
import { toIsoDay } from '../domain/dates';
import type { AppType, Desire, Game, IsoDay, Play, WishItem } from '../domain/types';

export type NewGame = Omit<Game, 'id' | 'addedAt' | 'owned' | 'favorite'> &
  Partial<Pick<Game, 'favorite' | 'addedAt'>>;

/** Accès aux données. Chaque fonction prend la base en option pour les tests. */
export function makeRepo(db: DepileDB = defaultDb) {
  return {
    db,

    /** Ajoute un jeu, ou renvoie l'id existant si ce bggId est déjà dans la ludothèque. */
    async addGame(game: NewGame): Promise<{ id: number; created: boolean }> {
      if (game.bggId != null) {
        const existing = await db.games.where('bggId').equals(game.bggId).first();
        if (existing?.id != null) return { id: existing.id, created: false };
      }
      const id = await db.games.add({
        favorite: false,
        addedAt: new Date().toISOString(),
        ...game,
        owned: true,
      });
      return { id: id as number, created: true };
    },

    async toggleFavorite(id: number): Promise<boolean> {
      const g = await db.games.get(id);
      if (!g) return false;
      await db.games.update(id, { favorite: !g.favorite });
      return !g.favorite;
    },

    setTypes(id: number, types: AppType[]) {
      return db.games.update(id, { types });
    },

    updateGame(id: number, changes: Partial<Omit<Game, 'id' | 'owned'>>) {
      return db.games.update(id, changes);
    },

    /** Supprime un jeu et toutes ses parties. */
    deleteGame(id: number) {
      return db.transaction('rw', db.games, db.plays, async () => {
        await db.plays.where('gameId').equals(id).delete();
        await db.games.delete(id);
      });
    },

    /** Enregistre une partie (aujourd'hui par défaut) et renvoie le total de parties du jeu. */
    async addPlay(gameId: number, date: IsoDay = toIsoDay(new Date()), note?: string): Promise<number> {
      const play: Play = note ? { gameId, date, note } : { gameId, date };
      await db.plays.add(play);
      return db.plays.where('gameId').equals(gameId).count();
    },

    deletePlay(id: number) {
      return db.plays.delete(id);
    },

    async addWish(item: Omit<WishItem, 'id' | 'addedAt'>): Promise<{ id: number; created: boolean }> {
      if (item.bggId != null) {
        const existing = await db.wish.where('bggId').equals(item.bggId).first();
        if (existing?.id != null) return { id: existing.id, created: false };
      }
      const id = await db.wish.add({ ...item, addedAt: new Date().toISOString() });
      return { id: id as number, created: true };
    },

    setDesire(id: number, desire: Desire) {
      return db.wish.update(id, { desire });
    },

    deleteWish(id: number) {
      return db.wish.delete(id);
    },

    /**
     * « Je l'ai ! » : crée le jeu dans la ludothèque (ou retrouve celui qui a le même bggId)
     * et retire le souhait, en une seule transaction. Renvoie l'id du jeu.
     */
    acquireWish(wishId: number): Promise<number> {
      return db.transaction('rw', db.wish, db.games, async () => {
        const w = await db.wish.get(wishId);
        if (!w) throw new Error('Souhait introuvable');
        const minPlayers = w.minPlayers ?? 1;
        const minTime = w.minTime ?? 30;
        const { id } = await this.addGame({
          bggId: w.bggId,
          name: w.name,
          thumbnail: w.thumbnail,
          minPlayers,
          maxPlayers: w.maxPlayers ?? minPlayers,
          minTime,
          maxTime: w.maxTime ?? minTime,
          types: w.types,
          bggCategories: [],
          bggMechanics: [],
          source: w.bggId != null ? 'bgg' : 'manual',
        });
        await db.wish.delete(wishId);
        return id;
      });
    },
  };
}

export type Repo = ReturnType<typeof makeRepo>;
export const repo = makeRepo();
