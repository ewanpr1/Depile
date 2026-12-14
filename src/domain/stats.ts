// Logique de stats : fonctions pures, « maintenant » toujours passé en paramètre.
import { daysAgo, lastMonths, monthKey, monthLabel } from './dates';
import type { Game, Play } from './types';

export type Period = '30j' | 'tout';

/** Fenêtre « 30 derniers jours » : aujourd'hui et les 29 jours précédents. */
export const WINDOW_DAYS = 30;

export const inLast30 = (p: Play, now: Date) => {
  const d = daysAgo(p.date, now);
  return d >= 0 && d < WINDOW_DAYS;
};

/** Durée moyenne d'une partie, en minutes. */
export const avgTime = (g: Pick<Game, 'minTime' | 'maxTime'>) => (g.minTime + g.maxTime) / 2;

export interface GameStats {
  total: number;
  last30: number;
  lastDate: string | null;
  /** null si jamais joué. */
  daysSinceLast: number | null;
}

/** Regroupe les parties par jeu (dates triées, plus récentes d'abord). */
export function playsByGame(plays: Play[]): Map<number, Play[]> {
  const map = new Map<number, Play[]>();
  for (const p of plays) {
    const list = map.get(p.gameId);
    if (list) list.push(p);
    else map.set(p.gameId, [p]);
  }
  for (const list of map.values()) list.sort((a, b) => b.date.localeCompare(a.date));
  return map;
}

export function gameStats(gamePlays: Play[], now: Date): GameStats {
  let lastDate: string | null = null;
  let last30 = 0;
  for (const p of gamePlays) {
    if (lastDate === null || p.date > lastDate) lastDate = p.date;
    if (inLast30(p, now)) last30++;
  }
  return {
    total: gamePlays.length,
    last30,
    lastDate,
    daysSinceLast: lastDate === null ? null : Math.max(0, daysAgo(lastDate, now)),
  };
}

/** Stats de tous les jeux, indexées par id. */
export function allGameStats(games: Game[], plays: Play[], now: Date): Map<number, GameStats> {
  const byGame = playsByGame(plays);
  return new Map(games.map((g) => [g.id!, gameStats(byGame.get(g.id!) ?? [], now)]));
}

export interface MonthBar {
  key: string;
  label: string;
  count: number;
}

/** Histogramme des parties sur les `months` derniers mois (mois courant inclus). */
export function monthlyHistogram(gamePlays: Play[], now: Date, months = 6): MonthBar[] {
  const keys = lastMonths(now, months);
  const counts = new Map(keys.map((k) => [k, 0]));
  for (const p of gamePlays) {
    const k = monthKey(p.date);
    if (counts.has(k)) counts.set(k, counts.get(k)! + 1);
  }
  return keys.map((key) => ({ key, label: monthLabel(key), count: counts.get(key)! }));
}

export interface Overview {
  plays: number;
  distinctGames: number;
  /** Somme des durées moyennes des parties, en minutes. */
  minutes: number;
  /** Jeux possédés jamais joués (toutes périodes confondues). */
  neverPlayed: number;
}

function playsInPeriod(plays: Play[], period: Period, now: Date) {
  return period === 'tout' ? plays : plays.filter((p) => inLast30(p, now));
}

export function overview(games: Game[], plays: Play[], period: Period, now: Date): Overview {
  const gamesById = new Map(games.map((g) => [g.id!, g]));
  const scoped = playsInPeriod(plays, period, now).filter((p) => gamesById.has(p.gameId));
  const played = new Set(plays.map((p) => p.gameId));
  return {
    plays: scoped.length,
    distinctGames: new Set(scoped.map((p) => p.gameId)).size,
    minutes: Math.round(scoped.reduce((sum, p) => sum + avgTime(gamesById.get(p.gameId)!), 0)),
    neverPlayed: games.filter((g) => !played.has(g.id!)).length,
  };
}

export interface Ranked {
  game: Game;
  count: number;
}

/** Les `n` jeux les plus joués sur la période (égalité : ordre alphabétique). */
export function topPlayed(games: Game[], plays: Play[], period: Period, now: Date, n = 4): Ranked[] {
  const counts = new Map<number, number>();
  for (const p of playsInPeriod(plays, period, now)) counts.set(p.gameId, (counts.get(p.gameId) ?? 0) + 1);
  return games
    .filter((g) => counts.has(g.id!))
    .map((game) => ({ game, count: counts.get(game.id!)! }))
    .sort((a, b) => b.count - a.count || a.game.name.localeCompare(b.game.name, 'fr'))
    .slice(0, n);
}

export interface Forgotten {
  game: Game;
  daysSinceLast: number | null;
}

/**
 * Jeux à dépiler en priorité : jamais joués d'abord (les plus anciennement ajoutés en tête),
 * puis ceux dont la dernière partie est la plus ancienne.
 */
export function toUnpile(games: Game[], plays: Play[], now: Date, n = Infinity): Forgotten[] {
  const stats = allGameStats(games, plays, now);
  return games
    .map((game) => ({ game, daysSinceLast: stats.get(game.id!)!.daysSinceLast }))
    .sort((a, b) => {
      if (a.daysSinceLast === null && b.daysSinceLast === null)
        return a.game.addedAt.localeCompare(b.game.addedAt);
      if (a.daysSinceLast === null) return -1;
      if (b.daysSinceLast === null) return 1;
      return b.daysSinceLast - a.daysSinceLast || a.game.name.localeCompare(b.game.name, 'fr');
    })
    .slice(0, n);
}

/** Encart « Ressorti de la pile » : le jeu oublié depuis le plus longtemps. */
export function resurfaced(games: Game[], plays: Play[], now: Date): Forgotten | null {
  return toUnpile(games, plays, now, 1)[0] ?? null;
}
