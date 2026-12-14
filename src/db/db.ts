import { Dexie, type EntityTable } from 'dexie';
import type { BggRaw, Game, Play, WishItem } from '../domain/types';

export class DepileDB extends Dexie {
  games!: EntityTable<Game, 'id'>;
  plays!: EntityTable<Play, 'id'>;
  wish!: EntityTable<WishItem, 'id'>;
  bggRaw!: EntityTable<BggRaw, 'bggId'>;

  constructor(name = 'depile') {
    super(name);
    // Seuls les champs indexés sont listés ; les autres sont stockés quand même.
    this.version(1).stores({
      games: '++id, &bggId, name, addedAt, favorite',
      plays: '++id, gameId, date, [gameId+date]',
      wish: '++id, &bggId, desire, addedAt',
      bggRaw: 'bggId',
    });
  }
}

export const db = new DepileDB();
