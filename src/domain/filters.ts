// Filtres rapides, tris et recherche combinée : fonctions pures.
import { allGameStats, avgTime } from './stats';
import type { AppType, Game, Play } from './types';

export type QuickFilter = 'tous' | 'favoris' | 'deux' | 'court';
export type SortKey = 'recents' | 'alpha' | 'joues' | 'oublies';
export type DurationBand = 'lt15' | '15-30' | '30-60' | '60+';

export const QUICK_FILTERS: { key: QuickFilter; label: string }[] = [
  { key: 'tous', label: 'Tous' },
  { key: 'favoris', label: 'Favoris' },
  { key: 'deux', label: '2 joueurs' },
  { key: 'court', label: '< 30 min' },
];

export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'recents', label: 'Récents' },
  { key: 'alpha', label: 'A → Z' },
  { key: 'joues', label: 'Plus joués' },
  { key: 'oublies', label: 'Oubliés' },
];

export const DURATION_BANDS: { key: DurationBand; label: string }[] = [
  { key: 'lt15', label: '< 15′' },
  { key: '15-30', label: '15–30′' },
  { key: '30-60', label: '30–60′' },
  { key: '60+', label: '60′ +' },
];

/** 6 signifie « 6 joueurs ou plus ». */
export const MAX_PLAYERS_FILTER = 6;

export const supportsPlayers = (g: Game, n: number) =>
  n >= MAX_PLAYERS_FILTER ? g.maxPlayers >= n : g.minPlayers <= n && n <= g.maxPlayers;

/**
 * Tranches de durée sur la durée moyenne : < 15 ; 15 à 30 inclus ; plus de 30 à 60 inclus ; plus de 60.
 * Chaque durée tombe ainsi dans une seule tranche.
 */
export function inBand(g: Game, band: DurationBand): boolean {
  const t = avgTime(g);
  switch (band) {
    case 'lt15':
      return t < 15;
    case '15-30':
      return t >= 15 && t <= 30;
    case '30-60':
      return t > 30 && t <= 60;
    case '60+':
      return t > 60;
  }
}

export function applyQuickFilter(games: Game[], f: QuickFilter): Game[] {
  switch (f) {
    case 'tous':
      return games;
    case 'favoris':
      return games.filter((g) => g.favorite);
    case 'deux':
      return games.filter((g) => supportsPlayers(g, 2));
    case 'court':
      // « < 30 min » : mêmes jeux que les tranches < 15 et 15–30.
      return games.filter((g) => avgTime(g) <= 30);
  }
}

export function sortGames(games: Game[], key: SortKey, plays: Play[], now: Date): Game[] {
  const byName = (a: Game, b: Game) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
  const list = [...games];
  if (key === 'alpha') return list.sort(byName);
  if (key === 'recents') return list.sort((a, b) => b.addedAt.localeCompare(a.addedAt) || byName(a, b));
  const stats = allGameStats(games, plays, now);
  if (key === 'joues')
    return list.sort((a, b) => stats.get(b.id!)!.total - stats.get(a.id!)!.total || byName(a, b));
  // Oubliés : jamais joués d'abord, puis dernière partie la plus ancienne.
  const age = (g: Game) => stats.get(g.id!)!.daysSinceLast ?? Infinity;
  return list.sort((a, b) => age(b) - age(a) || byName(a, b));
}

export interface SearchCriteria {
  text: string;
  players: number | null;
  duration: DurationBand | null;
  types: AppType[];
  favoritesOnly: boolean;
}

export const EMPTY_SEARCH: SearchCriteria = {
  text: '',
  players: null,
  duration: null,
  types: [],
  favoritesOnly: false,
};

/** Minuscules sans accents, pour une recherche tolérante. */
export const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Un jeu correspond si tous les critères renseignés sont vrais.
 * Types : il suffit qu'un des types choisis soit présent.
 */
export function matches(g: Game, c: SearchCriteria): boolean {
  const q = normalize(c.text);
  if (q && !normalize(g.name).includes(q)) return false;
  if (c.players != null && !supportsPlayers(g, c.players)) return false;
  if (c.duration && !inBand(g, c.duration)) return false;
  if (c.types.length && !c.types.some((t) => g.types.includes(t))) return false;
  if (c.favoritesOnly && !g.favorite) return false;
  return true;
}

export const search = (games: Game[], c: SearchCriteria) => games.filter((g) => matches(g, c));

export const isEmptySearch = (c: SearchCriteria) =>
  !c.text.trim() && c.players == null && !c.duration && !c.types.length && !c.favoritesOnly;

/** Message encourageant quand aucun jeu ne correspond : propose d'élargir le critère le plus restrictif. */
export function emptyHint(c: SearchCriteria): string {
  const base = 'Aucun jeu ne colle à tes filtres.';
  if (c.duration) return `${base} Et si on élargissait la durée ?`;
  if (c.types.length > 1) return `${base} Et si on gardait un seul type ?`;
  if (c.types.length) return `${base} Et si on essayait un autre type ?`;
  if (c.players != null) return `${base} Et si on changeait le nombre de joueurs ?`;
  if (c.favoritesOnly) return `${base} Et si on regardait au-delà des favoris ?`;
  if (c.text.trim()) return `Aucun jeu ne s’appelle comme ça. Vérifie l’orthographe ?`;
  return base;
}
