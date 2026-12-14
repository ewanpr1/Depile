import { describe, expect, it } from 'vitest';
import {
  EMPTY_SEARCH,
  applyQuickFilter,
  emptyHint,
  inBand,
  isEmptySearch,
  search,
  sortGames,
  supportsPlayers,
  type SearchCriteria,
} from './filters';
import { NOW, game, play } from './testData';

const azul = game({
  name: 'Azul',
  minPlayers: 2,
  maxPlayers: 4,
  minTime: 30,
  maxTime: 45,
  types: ['Abstrait', 'Familial'],
  favorite: true,
  addedAt: '2026-03-01T00:00:00Z',
});
const pandemic = game({
  name: 'Pandémie',
  minPlayers: 2,
  maxPlayers: 4,
  minTime: 45,
  maxTime: 45,
  types: ['Coopératif'],
  addedAt: '2026-01-01T00:00:00Z',
});
const jaipur = game({
  name: 'Jaipur',
  minPlayers: 2,
  maxPlayers: 2,
  minTime: 30,
  maxTime: 30,
  types: ['Familial'],
  addedAt: '2026-02-01T00:00:00Z',
});
const codenames = game({
  name: 'Codenames',
  minPlayers: 2,
  maxPlayers: 8,
  minTime: 15,
  maxTime: 15,
  types: ['Ambiance', 'Party'],
  favorite: true,
  addedAt: '2026-04-01T00:00:00Z',
});
const twilight = game({
  name: 'Twilight Imperium',
  minPlayers: 3,
  maxPlayers: 6,
  minTime: 240,
  maxTime: 480,
  types: ['Stratégie'],
  addedAt: '2026-05-01T00:00:00Z',
});
const timeBomb = game({ name: 'Time Bomb', minPlayers: 4, maxPlayers: 8, minTime: 10, maxTime: 10 });
const all = [azul, pandemic, jaipur, codenames, twilight, timeBomb];
const names = (gs: { name: string }[]) => gs.map((g) => g.name);
const crit = (c: Partial<SearchCriteria>) => ({ ...EMPTY_SEARCH, ...c });

describe('joueurs', () => {
  it('nombre choisi dans [min, max]', () => {
    expect(supportsPlayers(jaipur, 2)).toBe(true);
    expect(supportsPlayers(jaipur, 3)).toBe(false);
    expect(supportsPlayers(twilight, 2)).toBe(false);
  });
  it('6 = « 6 et plus » : il suffit que le max soit ≥ 6', () => {
    expect(supportsPlayers(twilight, 6)).toBe(true);
    expect(supportsPlayers(codenames, 6)).toBe(true);
    expect(supportsPlayers(azul, 6)).toBe(false);
  });
});

describe('tranches de durée (durée moyenne)', () => {
  it('chaque durée tombe dans une seule tranche', () => {
    const bands = ['lt15', '15-30', '30-60', '60+'] as const;
    for (const t of [5, 14.5, 15, 30, 30.5, 60, 61, 360]) {
      const g = game({ name: 'x', minTime: t, maxTime: t });
      expect(bands.filter((b) => inBand(g, b))).toHaveLength(1);
    }
  });
  it('bornes', () => {
    expect(inBand(codenames, '15-30')).toBe(true); // 15
    expect(inBand(jaipur, '15-30')).toBe(true); // 30
    expect(inBand(azul, '30-60')).toBe(true); // 37,5
    expect(inBand(timeBomb, 'lt15')).toBe(true); // 10
    expect(inBand(twilight, '60+')).toBe(true);
  });
});

describe('filtres rapides', () => {
  it('Tous / Favoris / 2 joueurs / < 30 min', () => {
    expect(applyQuickFilter(all, 'tous')).toHaveLength(6);
    expect(names(applyQuickFilter(all, 'favoris'))).toEqual(['Azul', 'Codenames']);
    expect(names(applyQuickFilter(all, 'deux'))).toEqual(['Azul', 'Pandémie', 'Jaipur', 'Codenames']);
    expect(names(applyQuickFilter(all, 'court'))).toEqual(['Jaipur', 'Codenames', 'Time Bomb']);
  });
});

describe('tris', () => {
  const plays = [
    play(pandemic.id!, '2026-12-01'),
    play(pandemic.id!, '2026-12-02'),
    play(azul.id!, '2026-06-01'),
    play(jaipur.id!, '2026-12-10'),
  ];
  it('récents : date d’ajout décroissante', () => {
    expect(names(sortGames([azul, pandemic, jaipur], 'recents', plays, NOW))).toEqual([
      'Azul',
      'Jaipur',
      'Pandémie',
    ]);
  });
  it('alphabétique, sans tenir compte des accents ni de la casse', () => {
    const p = game({ name: 'pacman' });
    expect(names(sortGames([pandemic, azul, p], 'alpha', [], NOW))).toEqual(['Azul', 'pacman', 'Pandémie']);
  });
  it('plus joués', () => {
    expect(names(sortGames([azul, pandemic, jaipur, codenames], 'joues', plays, NOW))).toEqual([
      'Pandémie',
      'Azul',
      'Jaipur',
      'Codenames',
    ]);
  });
  it('oubliés : jamais joués puis dernière partie la plus ancienne', () => {
    expect(names(sortGames([jaipur, azul, codenames, pandemic, twilight], 'oublies', plays, NOW))).toEqual([
      'Codenames',
      'Twilight Imperium',
      'Azul',
      'Pandémie',
      'Jaipur',
    ]);
  });
  it('ne modifie pas la liste d’origine', () => {
    const list = [jaipur, azul];
    sortGames(list, 'alpha', [], NOW);
    expect(names(list)).toEqual(['Jaipur', 'Azul']);
  });
});

describe('recherche combinée', () => {
  it('sans critère : tout', () => {
    expect(search(all, EMPTY_SEARCH)).toHaveLength(6);
    expect(isEmptySearch(EMPTY_SEARCH)).toBe(true);
  });
  it('texte sans accents ni casse', () => {
    expect(names(search(all, crit({ text: 'pandemie' })))).toEqual(['Pandémie']);
    expect(names(search(all, crit({ text: '  IMPERIUM ' })))).toEqual(['Twilight Imperium']);
  });
  it('types : au moins un des types choisis', () => {
    expect(names(search(all, crit({ types: ['Coopératif', 'Party'] })))).toEqual(['Pandémie', 'Codenames']);
  });
  it('tous les critères se cumulent', () => {
    expect(names(search(all, crit({ players: 2, duration: '15-30' })))).toEqual(['Jaipur', 'Codenames']);
    expect(names(search(all, crit({ players: 2, duration: '15-30', favoritesOnly: true })))).toEqual([
      'Codenames',
    ]);
    expect(search(all, crit({ players: 6, types: ['Familial'] }))).toEqual([]);
    expect(isEmptySearch(crit({ players: 6 }))).toBe(false);
  });
});

describe('emptyHint', () => {
  it('suggère d’élargir le critère le plus restrictif', () => {
    expect(emptyHint(crit({ duration: 'lt15', players: 6 }))).toBe(
      'Aucun jeu ne colle à tes filtres. Et si on élargissait la durée ?',
    );
    expect(emptyHint(crit({ players: 6 }))).toMatch(/nombre de joueurs/);
    expect(emptyHint(crit({ text: 'zzz' }))).toMatch(/orthographe/);
  });
});
