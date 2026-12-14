import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { DepileDB } from './db';
import { makeRepo, type Repo } from './repo';

let repo: Repo;
let n = 0;
beforeEach(() => {
  repo = makeRepo(new DepileDB(`test-${n++}`));
});

const base = {
  name: 'Azul',
  minPlayers: 2,
  maxPlayers: 4,
  minTime: 30,
  maxTime: 45,
  types: [],
  bggCategories: [],
  bggMechanics: [],
  source: 'bgg' as const,
};

describe('jeux', () => {
  it('dédoublonne par bggId', async () => {
    const a = await repo.addGame({ ...base, bggId: 230802 });
    const b = await repo.addGame({ ...base, bggId: 230802, name: 'Azul (doublon)' });
    expect(b).toEqual({ id: a.id, created: false });
    expect(await repo.db.games.count()).toBe(1);
  });
  it('accepte plusieurs jeux manuels sans bggId', async () => {
    await repo.addGame({ ...base, source: 'manual' });
    await repo.addGame({ ...base, source: 'manual' });
    expect(await repo.db.games.count()).toBe(2);
  });
  it('favori et suppression en cascade des parties', async () => {
    const { id } = await repo.addGame(base);
    expect(await repo.toggleFavorite(id)).toBe(true);
    expect(await repo.addPlay(id, '2026-12-01')).toBe(1);
    expect(await repo.addPlay(id, '2026-12-02', 'Revanche !')).toBe(2);
    await repo.deleteGame(id);
    expect(await repo.db.plays.count()).toBe(0);
  });
});

describe('souhaits', () => {
  it('« Je l’ai ! » transfère le souhait dans la ludothèque', async () => {
    const { id: wishId } = await repo.addWish({
      name: 'Cascadia',
      bggId: 295947,
      minPlayers: 1,
      maxPlayers: 4,
      minTime: 30,
      maxTime: 45,
      types: ['Familial'],
      desire: 3,
    });
    const gameId = await repo.acquireWish(wishId);
    expect(await repo.db.wish.count()).toBe(0);
    expect(await repo.db.games.get(gameId)).toMatchObject({
      name: 'Cascadia',
      bggId: 295947,
      types: ['Familial'],
      owned: true,
      favorite: false,
      source: 'bgg',
    });
  });
  it('« Je l’ai ! » sur un jeu déjà possédé ne crée pas de doublon', async () => {
    const { id: existing } = await repo.addGame({ ...base, bggId: 1 });
    const { id: wishId } = await repo.addWish({ name: 'Azul', bggId: 1, types: [], desire: 1 });
    expect(await repo.acquireWish(wishId)).toBe(existing);
    expect(await repo.db.games.count()).toBe(1);
  });
});
