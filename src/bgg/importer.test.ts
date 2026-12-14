import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import csv from './fixtures/collection.csv?raw';
import thingsXml from './fixtures/things.xml?raw';
import { DepileDB } from '../db/db';
import { makeRepo, type Repo } from '../db/repo';
import { parseCollectionCsv } from './csv';
import { addThingAsGame, desireFromPriority, importCollection, thingToGame } from './importer';
import { MockBggClient } from './MockBggClient';
import { parseThings } from './parse';
import { BggError, type BggClient } from './types';

const noWait = async () => {};
const client = new MockBggClient(0, noWait);
const things = parseThings(thingsXml);
const thing = (id: number) => things.find((t) => t.bggId === id)!;

let repo: Repo;
let n = 0;
beforeEach(() => {
  repo = makeRepo(new DepileDB(`import-${n++}`));
});

describe('thingToGame', () => {
  it('applique le mapping de types', () => {
    expect(thingToGame(thing(30549)).types).toEqual(['Coopératif', 'Familial', 'Stratégie']);
    expect(thingToGame(thing(36218)).types).toEqual(['Deckbuilding', 'Stratégie']);
    expect(thingToGame(thing(178900)).types).toEqual(['Enquête', 'Party', 'Ambiance']);
  });
  it('remplit joueurs et durées', () => {
    expect(thingToGame(thing(9209))).toMatchObject({
      minPlayers: 2,
      maxPlayers: 5,
      minTime: 30,
      maxTime: 60,
    });
  });
});

it('priorité de souhait BGG → envie', () => {
  expect([1, 2, 3, 4, 5, undefined].map(desireFromPriority)).toEqual([3, 3, 2, 1, 1, 2]);
});

it('ajout d’un jeu BGG : brut stocké à part, pas de doublon', async () => {
  const a = await addThingAsGame(repo, thing(230802));
  const b = await addThingAsGame(repo, thing(230802));
  expect(b).toEqual({ id: a.id, created: false });
  expect((await repo.db.bggRaw.get(230802))?.xml).toContain('id="230802"');
});

describe('importCollection', () => {
  it('importe la collection « demo » par API : possédés et souhaits', async () => {
    const items = await client.getCollection('demo');
    const report = await importCollection(items, { repo, client, source: 'bgg' });
    expect(report).toEqual({ added: 6, alreadyThere: 0, wishes: 2, detailsMissing: false });
    const azul = await repo.db.games.where('bggId').equals(230802).first();
    expect(azul).toMatchObject({ types: ['Abstrait', 'Familial'], source: 'bgg' });
    // Le nom choisi dans la collection (localisé) est gardé.
    expect((await repo.db.games.where('bggId').equals(30549).first())?.name).toBe('Pandémie');
    expect((await repo.db.wish.where('bggId').equals(295947).first())?.desire).toBe(3);
    expect(await repo.db.bggRaw.count()).toBe(8);
  });

  it('réimport : rien en double', async () => {
    const items = await client.getCollection('demo');
    await importCollection(items, { repo, client, source: 'bgg' });
    const again = await importCollection(items, { repo, client, source: 'bgg' });
    expect(again).toMatchObject({ added: 0, alreadyThere: 6, wishes: 0 });
    expect(await repo.db.games.count()).toBe(6);
    expect(await repo.db.wish.count()).toBe(2);
  });

  it('CSV hors ligne : importe quand même, sans les détails', async () => {
    const offline: BggClient = Object.assign(new MockBggClient(0, noWait), {
      getThings: () => Promise.reject(new BggError('offline')),
    });
    const report = await importCollection(parseCollectionCsv(csv), { repo, client: offline, source: 'csv' });
    expect(report).toEqual({ added: 2, alreadyThere: 0, wishes: 1, detailsMissing: true });
    expect(await repo.db.games.where('bggId').equals(9209).first()).toMatchObject({
      name: 'Les Aventuriers du Rail',
      types: [],
      source: 'csv',
      minPlayers: 2,
      maxPlayers: 5,
    });
  });

  it('un souhait déjà possédé n’est pas ajouté aux souhaits', async () => {
    await addThingAsGame(repo, thing(295947));
    const report = await importCollection(parseCollectionCsv(csv), { repo, client, source: 'csv' });
    expect(report.wishes).toBe(0);
  });
});
