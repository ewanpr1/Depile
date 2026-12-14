import { describe, expect, it } from 'vitest';
import csv from './fixtures/collection.csv?raw';
import { CsvFormatError, parseCollectionCsv, parseCsv } from './csv';

describe('parseCsv', () => {
  it('gère guillemets, guillemets doublés, virgules et retours à la ligne dans un champ', () => {
    expect(parseCsv('a,b\r\n"x, y","il dit ""salut""\nencore"\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'il dit "salut"\nencore'],
    ]);
  });
  it('ignore le BOM et les lignes vides', () => {
    expect(parseCsv('\uFEFFa\n\n1\n')).toEqual([['a'], ['1']]);
  });
});

describe('parseCollectionCsv', () => {
  const items = parseCollectionCsv(csv);
  it('lit les jeux et ignore les extensions', () => {
    expect(items.map((i) => i.name)).toEqual(['Azul', 'Les Aventuriers du Rail', 'Cascadia', 'Dominion']);
  });
  it('lit possession, souhait, priorité, joueurs et durées', () => {
    expect(items[0]).toMatchObject({
      bggId: 230802,
      own: true,
      wishlist: false,
      minPlayers: 2,
      maxPlayers: 4,
      minPlayTime: 30,
      maxPlayTime: 45,
      year: 2017,
      numPlays: 12,
    });
    expect(items[2]).toMatchObject({ own: false, wishlist: true, wishlistPriority: 2 });
    expect(items[3]).toMatchObject({ own: false, wishlist: false });
  });
  it('refuse un fichier qui n’est pas un export BGG', () => {
    expect(() => parseCollectionCsv('nom,prix\nAzul,30')).toThrow(CsvFormatError);
    expect(() => parseCollectionCsv('')).toThrow(CsvFormatError);
  });
  it('dédoublonne par objectid', () => {
    const twice = 'objectname,objectid,own\nAzul,1,1\nAzul (bis),1,1\n';
    expect(parseCollectionCsv(twice)).toHaveLength(1);
  });
});
