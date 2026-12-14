import { describe, expect, it } from 'vitest';
import { daysAgo, lastMonths, toIsoDay } from './dates';
import { avgTime, gameStats, monthlyHistogram, overview, resurfaced, topPlayed, toUnpile } from './stats';
import { NOW, game, play } from './testData';

const azul = game({ name: 'Azul', minTime: 30, maxTime: 45, addedAt: '2026-01-01T00:00:00Z' });
const dixit = game({ name: 'Dixit', minTime: 30, maxTime: 30, addedAt: '2026-02-01T00:00:00Z' });
const skyjo = game({ name: 'Skyjo', minTime: 15, maxTime: 25, addedAt: '2026-03-01T00:00:00Z' });
const neuf = game({ name: 'Cascadia', addedAt: '2026-04-01T00:00:00Z' });
const neuf2 = game({ name: 'Akropolis', addedAt: '2026-05-01T00:00:00Z' });
const games = [azul, dixit, skyjo, neuf, neuf2];

const plays = [
  play(azul.id!, '2026-12-13'), // aujourd'hui
  play(azul.id!, '2026-12-01'),
  play(azul.id!, '2026-11-14'), // il y a 29 jours : dans la fenêtre
  play(azul.id!, '2026-11-13'), // il y a 30 jours : hors fenêtre
  play(dixit.id!, '2026-06-13'), // il y a 6 mois
  play(skyjo.id!, '2026-12-10'),
  play(skyjo.id!, '2025-12-10'),
];

describe('dates', () => {
  it('compte les jours en calendrier local, pas en heures', () => {
    expect(daysAgo('2026-12-13', NOW)).toBe(0);
    expect(daysAgo('2026-12-12', new Date(2026, 11, 13, 0, 5))).toBe(1);
    // Passage à l'heure d'hiver (25 oct. 2026) : toujours un nombre entier de jours.
    expect(daysAgo('2026-10-24', new Date(2026, 9, 26, 12))).toBe(2);
  });
  it('formate un jour local', () => {
    expect(toIsoDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('liste les 6 derniers mois en traversant l’année', () => {
    expect(lastMonths(new Date(2026, 1, 15), 6)).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
  });
});

describe('gameStats', () => {
  it('compte total, 30 jours (bornes incluses/exclues) et jours depuis la dernière', () => {
    const s = gameStats(
      plays.filter((p) => p.gameId === azul.id),
      NOW,
    );
    expect(s).toEqual({ total: 4, last30: 3, lastDate: '2026-12-13', daysSinceLast: 0 });
  });
  it('renvoie null pour un jeu jamais joué', () => {
    expect(gameStats([], NOW)).toEqual({ total: 0, last30: 0, lastDate: null, daysSinceLast: null });
  });
  it('ignore l’ordre des parties', () => {
    const s = gameStats([play(1, '2026-12-01'), play(1, '2026-12-11'), play(1, '2026-11-01')], NOW);
    expect(s.lastDate).toBe('2026-12-11');
    expect(s.daysSinceLast).toBe(2);
  });
});

describe('monthlyHistogram', () => {
  it('répartit sur 6 mois, mois courant inclus, et ignore le reste', () => {
    const h = monthlyHistogram(plays, NOW);
    expect(h.map((b) => b.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(h.map((b) => b.count)).toEqual([0, 0, 0, 0, 2, 3]);
    expect(h[5]!.label).toBe('déc.');
  });
});

describe('overview', () => {
  it('30 derniers jours', () => {
    expect(overview(games, plays, '30j', NOW)).toEqual({
      plays: 4, // 3 Azul + 1 Skyjo
      distinctGames: 2,
      minutes: Math.round(3 * 37.5 + 20),
      neverPlayed: 2,
    });
  });
  it('depuis toujours', () => {
    expect(overview(games, plays, 'tout', NOW)).toEqual({
      plays: 7,
      distinctGames: 3,
      minutes: Math.round(4 * 37.5 + 30 + 2 * 20),
      neverPlayed: 2,
    });
  });
  it('ignore les parties de jeux supprimés', () => {
    expect(overview([azul], [play(999, '2026-12-13')], 'tout', NOW).plays).toBe(0);
  });
  it('base vide', () => {
    expect(overview([], [], '30j', NOW)).toEqual({ plays: 0, distinctGames: 0, minutes: 0, neverPlayed: 0 });
  });
});

describe('topPlayed', () => {
  it('classe par nombre de parties sur la période', () => {
    expect(topPlayed(games, plays, 'tout', NOW).map((r) => [r.game.name, r.count])).toEqual([
      ['Azul', 4],
      ['Skyjo', 2],
      ['Dixit', 1],
    ]);
    expect(topPlayed(games, plays, '30j', NOW).map((r) => r.game.name)).toEqual(['Azul', 'Skyjo']);
  });
  it('limite à n et départage par ordre alphabétique', () => {
    const tie = [play(skyjo.id!, '2026-12-01'), play(dixit.id!, '2026-12-01')];
    expect(topPlayed(games, tie, 'tout', NOW, 1).map((r) => r.game.name)).toEqual(['Dixit']);
  });
});

describe('toUnpile / resurfaced', () => {
  it('jamais joués d’abord (plus anciens ajouts en tête), puis les plus oubliés', () => {
    expect(toUnpile(games, plays, NOW).map((f) => f.game.name)).toEqual([
      'Cascadia',
      'Akropolis',
      'Dixit',
      'Skyjo',
      'Azul',
    ]);
  });
  it('« Ressorti de la pile » = premier de la liste', () => {
    expect(resurfaced(games, plays, NOW)?.game.name).toBe('Cascadia');
    expect(resurfaced([azul, dixit], plays, NOW)).toEqual({ game: dixit, daysSinceLast: 183 });
    expect(resurfaced([], [], NOW)).toBeNull();
  });
});

it('avgTime', () => {
  expect(avgTime({ minTime: 30, maxTime: 45 })).toBe(37.5);
});
