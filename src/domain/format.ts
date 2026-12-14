// Libellés affichés : fonctions pures.
import type { Game } from './types';

type Range = { minPlayers?: number; maxPlayers?: number; minTime?: number; maxTime?: number };

const range = (a?: number, b?: number) => {
  if (a == null && b == null) return null;
  if (a == null || b == null || a === b) return String(a ?? b);
  return `${a}–${b}`;
};

/** « 2–4 j. » (court) ou « 2–4 joueurs » (long). */
export function playersLabel(g: Range, long = false): string | null {
  const r = range(g.minPlayers, g.maxPlayers);
  if (r == null) return null;
  if (!long) return `${r} j.`;
  return r === '1' ? '1 joueur' : `${r} joueurs`;
}

/** « 30–45′ » (court) ou « 30–45 min » (long). */
export function timeLabel(g: Range, long = false): string | null {
  const r = range(g.minTime, g.maxTime);
  if (r == null) return null;
  return long ? `${r} min` : `${r}′`;
}

/** « 2–4 j. · 30–45′ · Abstrait » */
export function metaLine(g: Range & { types: string[] }): string {
  return [playersLabel(g), timeLabel(g), g.types[0]].filter(Boolean).join(' · ');
}

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** « Joué 12 fois · 3 ces 30 j » */
export function playsLine(total: number, last30: number): string {
  if (total === 0) return 'Jamais joué';
  const base = total === 1 ? 'Joué 1 fois' : `Joué ${total} fois`;
  return last30 > 0 ? `${base} · ${last30} ces 30 j` : base;
}

/** Durée de jeu : « 45 min », « 9 h », « 2 h 30 ». */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return m === 0 || h >= 10 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** Ancienneté compacte pour une tuile : « 0 j », « 12 j », « 7 mois », « 2 ans ». */
export function sinceShort(days: number): string {
  if (days < 31) return `${days} j`;
  if (days < 365) return `${Math.floor(days / 30.44)} mois`;
  return plural(Math.floor(days / 365.25), 'an', 'ans');
}

/** « aujourd'hui », « hier », « depuis 12 jours », « depuis 7 mois », « depuis 1 an ». */
export function sinceLong(days: number): string {
  if (days === 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  if (days < 31) return `depuis ${days} jours`;
  return `depuis ${sinceShort(days)}`;
}

const DATE_FMT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** « samedi 13 décembre 2026 » pour un jour YYYY-MM-DD. */
export function longDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return DATE_FMT.format(new Date(y, m - 1, d));
}

export const gameCount = (n: number) => plural(n, 'jeu', 'jeux');

/** Première lettre affichable (pour les jaquettes de remplacement). */
export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

export type { Game };
