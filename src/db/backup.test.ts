import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { loadDemo } from '../domain/demo';
import { BackupError, backupFileName, exportBackup, parseBackup, restoreBackup } from './backup';
import { DepileDB } from './db';
import { makeRepo } from './repo';

let n = 0;
const fresh = () => new DepileDB(`backup-${n++}`);
const NOW = new Date('2026-12-13T10:00:00Z');

describe('sauvegarde JSON', () => {
  it('aller-retour complet : jeux, parties, souhaits, brut BGG, favoris et ids conservés', async () => {
    const a = fresh();
    await loadDemo(makeRepo(a), NOW);
    await a.bggRaw.put({ bggId: 230802, fetchedAt: NOW.toISOString(), xml: '<item id="230802"/>' });
    const first = await a.games.toCollection().first();
    await a.games.update(first!.id!, { favorite: true, types: ['Abstrait'] });

    const json = JSON.stringify(await exportBackup(a, NOW));
    const b = fresh();
    await makeRepo(b).addGame({
      name: 'À écraser',
      minPlayers: 1,
      maxPlayers: 2,
      minTime: 10,
      maxTime: 10,
      types: [],
      bggCategories: [],
      bggMechanics: [],
      source: 'manual',
    });
    await restoreBackup(b, parseBackup(json));

    expect(await b.games.toArray()).toEqual(await a.games.toArray());
    expect(await b.plays.toArray()).toEqual(await a.plays.toArray());
    expect(await b.wish.toArray()).toEqual(await a.wish.toArray());
    expect(await b.bggRaw.get(230802)).toMatchObject({ xml: '<item id="230802"/>' });
    expect((await b.games.get(first!.id!))?.favorite).toBe(true);
  });

  it('nom de fichier daté', () => {
    expect(backupFileName(NOW)).toBe('depile-sauvegarde-2026-12-13.json');
  });

  it('refuse les fichiers invalides sans toucher la base', () => {
    expect(() => parseBackup('pas du json')).toThrow(BackupError);
    expect(() => parseBackup('{"format":"autre"}')).toThrow(/format inconnu/);
    expect(() => parseBackup('{"format":"depile-backup","version":99}')).toThrow(/version/);
    const base = { format: 'depile-backup', version: 1, games: [], wish: [], bggRaw: [] };
    expect(() =>
      parseBackup(JSON.stringify({ ...base, plays: [{ id: 1, gameId: 7, date: '2026-01-01' }] })),
    ).toThrow(/plays/);
    expect(() =>
      parseBackup(
        JSON.stringify({
          ...base,
          games: [
            {
              id: 1,
              name: 'X',
              minPlayers: 1,
              maxPlayers: 2,
              minTime: 5,
              maxTime: 5,
              types: ['Inconnu'],
              bggCategories: [],
              bggMechanics: [],
              favorite: false,
              addedAt: '',
            },
          ],
        }),
      ),
    ).toThrow(/games/);
  });
});
